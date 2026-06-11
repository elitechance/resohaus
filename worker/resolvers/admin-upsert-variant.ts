import type { ResolverContext, DbVariantRow } from '../lib/types';
import { requireAdmin } from '../lib/auth/require';
import { mapVariant } from '../lib/catalog/map-rows';

interface Input {
  productId: string;
  sku: string;
  optionLabel: string;
  priceCents: number;
  weightG?: number | null;
}

export default async function adminUpsertVariant(
  _parent: unknown,
  args: { input: Input },
  ctx: ResolverContext,
) {
  const auth = requireAdmin(ctx);
  const { input } = args;

  // Verify product belongs to tenant
  const product = await ctx.db
    .prepare(`SELECT id FROM products WHERE id = ? AND tenant_id = ?`)
    .bind(input.productId, auth.tenantId)
    .first<{ id: string }>();
  if (!product) throw new Error('Product not found');

  // Find by (product_id, option_label)
  const existing = await ctx.db
    .prepare(`SELECT * FROM product_variants WHERE product_id = ? AND option_label = ?`)
    .bind(input.productId, input.optionLabel)
    .first<DbVariantRow>();

  // Check sku uniqueness only when creating or changing
  if (!existing || existing.sku !== input.sku) {
    const skuClash = await ctx.db
      .prepare(`SELECT id FROM product_variants WHERE sku = ? AND id != ?`)
      .bind(input.sku, existing?.id ?? '')
      .first<{ id: string }>();
    if (skuClash) throw new Error(`SKU "${input.sku}" already taken`);
  }

  if (existing) {
    await ctx.db
      .prepare(
        `UPDATE product_variants SET sku = ?, price_cents = ?, weight_g = ? WHERE id = ?`,
      )
      .bind(input.sku, input.priceCents, input.weightG ?? null, existing.id)
      .run();
    const row = await ctx.db
      .prepare(`SELECT * FROM product_variants WHERE id = ?`)
      .bind(existing.id)
      .first<DbVariantRow>();
    return mapVariant(row!);
  }

  const id = `VAR-${crypto.randomUUID().slice(0, 8)}`;
  await ctx.db
    .prepare(
      `INSERT INTO product_variants (id, product_id, sku, option_label, price_cents, weight_g)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .bind(id, input.productId, input.sku, input.optionLabel, input.priceCents, input.weightG ?? null)
    .run();
  const row = await ctx.db
    .prepare(`SELECT * FROM product_variants WHERE id = ?`)
    .bind(id)
    .first<DbVariantRow>();
  return mapVariant(row!);
}
