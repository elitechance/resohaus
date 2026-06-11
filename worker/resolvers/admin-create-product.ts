import type { ResolverContext, DbProductRow } from '../lib/types';
import { requireAdmin } from '../lib/auth/require';
import { decorateProducts } from '../lib/catalog/load-product';

interface Input {
  slug: string;
  name: string;
  tagline?: string | null;
  description?: string | null;
  status?: 'draft' | 'active' | 'archived' | null;
  basePriceCents: number;
  currency?: string | null;
  isTaxExempt?: boolean | null;
  isCustomizable?: boolean | null;
  customizationTextEnabled?: boolean | null;
  customizationPhotoEnabled?: boolean | null;
  categoryIds?: string[] | null;
}

// Decide which granular flags to write given the input. Granular flags win;
// the legacy `isCustomizable` umbrella maps to BOTH text + photo enabled.
function resolveCustomizationFlags(input: {
  isCustomizable?: boolean | null;
  customizationTextEnabled?: boolean | null;
  customizationPhotoEnabled?: boolean | null;
}): { textEnabled: 0 | 1; photoEnabled: 0 | 1 } {
  const t = input.customizationTextEnabled;
  const p = input.customizationPhotoEnabled;
  if (t !== null && t !== undefined) {
    return { textEnabled: t ? 1 : 0, photoEnabled: (p ?? false) ? 1 : 0 };
  }
  if (p !== null && p !== undefined) {
    return { textEnabled: 0, photoEnabled: p ? 1 : 0 };
  }
  if (input.isCustomizable) return { textEnabled: 1, photoEnabled: 1 };
  return { textEnabled: 0, photoEnabled: 0 };
}

export default async function adminCreateProduct(
  _parent: unknown,
  args: { input: Input },
  ctx: ResolverContext,
) {
  const auth = requireAdmin(ctx);
  const { input } = args;

  if (!input.slug || !input.name) {
    throw new Error('slug and name are required');
  }

  const existing = await ctx.db
    .prepare(`SELECT id FROM products WHERE tenant_id = ? AND slug = ?`)
    .bind(auth.tenantId, input.slug)
    .first<{ id: string }>();
  if (existing) throw new Error(`slug "${input.slug}" already taken`);

  const id = `PRD-${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();

  const { textEnabled, photoEnabled } = resolveCustomizationFlags(input);
  // Keep `is_customizable` in sync with the granular flags so legacy callers
  // still see a sensible boolean.
  const legacyCustomizable = textEnabled || photoEnabled ? 1 : 0;

  await ctx.db
    .prepare(
      `INSERT INTO products (id, tenant_id, slug, name, tagline, description, status, base_price_cents, currency, is_tax_exempt, is_customizable, customization_text_enabled, customization_photo_enabled, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      id,
      auth.tenantId,
      input.slug,
      input.name,
      input.tagline ?? null,
      input.description ?? null,
      input.status ?? 'draft',
      input.basePriceCents,
      input.currency ?? 'USD',
      input.isTaxExempt ? 1 : 0,
      legacyCustomizable,
      textEnabled,
      photoEnabled,
      now,
      now,
    )
    .run();

  if (input.categoryIds && input.categoryIds.length > 0) {
    for (const catId of input.categoryIds) {
      await ctx.db
        .prepare(`INSERT OR IGNORE INTO product_category_assignments (product_id, category_id) VALUES (?, ?)`)
        .bind(id, catId)
        .run();
    }
  }

  const row = await ctx.db
    .prepare(`SELECT * FROM products WHERE id = ?`)
    .bind(id)
    .first<DbProductRow>();
  const [decorated] = await decorateProducts(ctx.db, [row!]);
  return decorated;
}
