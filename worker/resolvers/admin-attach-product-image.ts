import type { ResolverContext, DbAssetRow, DbImageRow } from '../lib/types';
import { requireAdmin } from '../lib/auth/require';
import { mapImage } from '../lib/catalog/map-rows';

interface Input {
  productId: string;
  assetId: string;
  altText?: string | null;
  position?: number | null;
}

export default async function adminAttachProductImage(
  _parent: unknown,
  args: { input: Input },
  ctx: ResolverContext,
) {
  const auth = requireAdmin(ctx);

  // Product belongs to tenant
  const product = await ctx.db
    .prepare(`SELECT id FROM products WHERE id = ? AND tenant_id = ?`)
    .bind(args.input.productId, auth.tenantId)
    .first<{ id: string }>();
  if (!product) throw new Error('Product not found');

  // Asset exists, belongs to tenant, READY
  const asset = await ctx.db
    .prepare(`SELECT * FROM assets WHERE id = ? AND tenant_id = ?`)
    .bind(args.input.assetId, auth.tenantId)
    .first<DbAssetRow>();
  if (!asset) throw new Error('Asset not found');
  if (asset.status !== 'READY') throw new Error(`Asset is not READY (status=${asset.status})`);

  // Make public if not already
  if (asset.is_public !== 1) {
    const token = crypto.randomUUID().replace(/-/g, '');
    await ctx.db
      .prepare(`UPDATE assets SET is_public = 1, public_token = ? WHERE id = ?`)
      .bind(token, asset.id)
      .run();
  }

  // Determine position: append unless explicit
  let position = args.input.position;
  if (position === undefined || position === null) {
    const max = await ctx.db
      .prepare(`SELECT COALESCE(MAX(position), -1) as p FROM product_images WHERE product_id = ?`)
      .bind(args.input.productId)
      .first<{ p: number }>();
    position = (max?.p ?? -1) + 1;
  }

  const id = `IMG-${crypto.randomUUID().slice(0, 8)}`;
  await ctx.db
    .prepare(
      `INSERT INTO product_images (id, product_id, asset_id, alt_text, position) VALUES (?, ?, ?, ?, ?)`,
    )
    .bind(id, args.input.productId, args.input.assetId, args.input.altText ?? null, position)
    .run();

  const row = await ctx.db
    .prepare(
      `SELECT pi.*, a.public_token AS token, a.r2_key AS key
       FROM product_images pi LEFT JOIN assets a ON a.id = pi.asset_id
       WHERE pi.id = ?`,
    )
    .bind(id)
    .first<DbImageRow & { token: string | null; key: string | null }>();
  return mapImage(row!);
}
