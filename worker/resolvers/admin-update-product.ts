import type { ResolverContext, DbProductRow } from '../lib/types';
import { requireAdmin } from '../lib/auth/require';
import { decorateProducts } from '../lib/catalog/load-product';

interface Input {
  slug?: string;
  name?: string;
  tagline?: string | null;
  description?: string | null;
  status?: 'draft' | 'active' | 'archived';
  basePriceCents?: number;
  currency?: string;
  isTaxExempt?: boolean;
  isCustomizable?: boolean;
  customizationTextEnabled?: boolean;
  customizationPhotoEnabled?: boolean;
  categoryIds?: string[];
}

export default async function adminUpdateProduct(
  _parent: unknown,
  args: { id: string; input: Input },
  ctx: ResolverContext,
) {
  const auth = requireAdmin(ctx);

  const existing = await ctx.db
    .prepare(`SELECT * FROM products WHERE id = ? AND tenant_id = ?`)
    .bind(args.id, auth.tenantId)
    .first<DbProductRow>();
  if (!existing) throw new Error('Product not found');

  // Resolve granular customization flags. Granular flags win; if only the
  // legacy `isCustomizable` is sent, map true → both modes on, false → both off.
  let nextTextEnabled: number | undefined;
  let nextPhotoEnabled: number | undefined;
  if (args.input.customizationTextEnabled !== undefined) {
    nextTextEnabled = args.input.customizationTextEnabled ? 1 : 0;
  }
  if (args.input.customizationPhotoEnabled !== undefined) {
    nextPhotoEnabled = args.input.customizationPhotoEnabled ? 1 : 0;
  }
  if (
    nextTextEnabled === undefined &&
    nextPhotoEnabled === undefined &&
    args.input.isCustomizable !== undefined
  ) {
    nextTextEnabled = args.input.isCustomizable ? 1 : 0;
    nextPhotoEnabled = args.input.isCustomizable ? 1 : 0;
  }
  // Derive the legacy is_customizable column whenever either granular flag changed.
  let nextLegacyCustomizable: number | undefined;
  if (nextTextEnabled !== undefined || nextPhotoEnabled !== undefined) {
    const t = nextTextEnabled ?? (existing.customization_text_enabled ?? 0);
    const p = nextPhotoEnabled ?? (existing.customization_photo_enabled ?? 0);
    nextLegacyCustomizable = t || p ? 1 : 0;
  }

  const sets: string[] = [];
  const params: unknown[] = [];
  const map: Record<string, [string, unknown]> = {
    slug: ['slug', args.input.slug],
    name: ['name', args.input.name],
    tagline: ['tagline', args.input.tagline],
    description: ['description', args.input.description],
    status: ['status', args.input.status],
    basePriceCents: ['base_price_cents', args.input.basePriceCents],
    currency: ['currency', args.input.currency],
    isTaxExempt: ['is_tax_exempt', args.input.isTaxExempt === undefined ? undefined : args.input.isTaxExempt ? 1 : 0],
    isCustomizable: ['is_customizable', nextLegacyCustomizable],
    customizationTextEnabled: ['customization_text_enabled', nextTextEnabled],
    customizationPhotoEnabled: ['customization_photo_enabled', nextPhotoEnabled],
  };
  for (const key of Object.keys(map) as (keyof typeof map)[]) {
    const [col, val] = map[key];
    if (val !== undefined) {
      sets.push(`${col} = ?`);
      params.push(val);
    }
  }

  if (sets.length === 0 && !args.input.categoryIds) {
    const [decorated] = await decorateProducts(ctx.db, [existing]);
    return decorated;
  }

  if (sets.length > 0) {
    sets.push(`updated_at = ?`);
    params.push(new Date().toISOString());
    params.push(args.id);
    await ctx.db
      .prepare(`UPDATE products SET ${sets.join(', ')} WHERE id = ?`)
      .bind(...params)
      .run();
  }

  if (args.input.categoryIds) {
    await ctx.db.prepare(`DELETE FROM product_category_assignments WHERE product_id = ?`).bind(args.id).run();
    for (const catId of args.input.categoryIds) {
      await ctx.db
        .prepare(`INSERT OR IGNORE INTO product_category_assignments (product_id, category_id) VALUES (?, ?)`)
        .bind(args.id, catId)
        .run();
    }
  }

  const row = await ctx.db
    .prepare(`SELECT * FROM products WHERE id = ?`)
    .bind(args.id)
    .first<DbProductRow>();
  const [decorated] = await decorateProducts(ctx.db, [row!]);
  return decorated;
}
