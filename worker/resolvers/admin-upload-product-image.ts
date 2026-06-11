// adminUploadProductImage — admin-only endpoint that uploads image bytes
// (base64 inline) AND attaches the resulting asset to a product as a
// product_image in a single round-trip. Avoids the multi-step
// lokalCreateAsset → PUT /assets/upload/{id} → adminAttachProductImage dance.
//
// Reuses the same idea as the customer-side `addCustomizationPhoto` but is
// gated by `requireAdmin` and writes a tenant-scoped admin-owned asset.

import type { ResolverContext, DbImageRow } from '../lib/types';
import { requireAdmin } from '../lib/auth/require';
import { mapImage } from '../lib/catalog/map-rows';

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB — admin-uploaded product photos can be larger than customer customizations.
const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

interface UploadInput {
  productId: string;
  fileName: string;
  mimeType: string;
  base64Data: string;
  altText?: string | null;
  position?: number | null;
}

function decodeBase64(b64: string): Uint8Array {
  const stripped = b64.replace(/^data:[^;]+;base64,/, '');
  const binary = atob(stripped);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

export default async function adminUploadProductImage(
  _parent: unknown,
  args: { input: UploadInput },
  ctx: ResolverContext,
) {
  const auth = requireAdmin(ctx);
  const { productId, fileName, mimeType, base64Data, altText } = args.input;

  if (!ALLOWED_MIME.includes(mimeType)) {
    throw new Error(`unsupported mime type: ${mimeType}`);
  }
  const bytes = decodeBase64(base64Data);
  if (bytes.byteLength > MAX_BYTES) {
    throw new Error(`image too large (max ${MAX_BYTES} bytes; got ${bytes.byteLength})`);
  }

  // Product must exist + belong to the admin's tenant.
  const product = await ctx.db
    .prepare(`SELECT id FROM products WHERE id = ? AND tenant_id = ?`)
    .bind(productId, auth.tenantId)
    .first<{ id: string }>();
  if (!product) throw new Error('Product not found');

  // R2 first; surface a clear error if the binding is missing.
  const env = (ctx as unknown as { env?: { R2_STORAGE?: R2Bucket } }).env;
  if (!env?.R2_STORAGE) throw new Error('R2_STORAGE binding missing');

  const assetId = `AST-PROD-${crypto.randomUUID().slice(0, 8)}`;
  const r2Key = `products/${productId}/${assetId}/${fileName}`;
  const now = new Date().toISOString();

  await env.R2_STORAGE.put(r2Key, bytes, { httpMetadata: { contentType: mimeType } });

  await ctx.db
    .prepare(
      `INSERT INTO assets (
        id, tenant_id, title, mime_type, status, size_bytes, r2_key, owner_id,
        entity_refs, tags, share, is_public, public_token, created_at, updated_at
      ) VALUES (?, ?, ?, ?, 'READY', ?, ?, ?, '[]', '[]', '{}', 1, ?, ?, ?)`,
    )
    .bind(
      assetId,
      auth.tenantId,
      fileName,
      mimeType,
      bytes.byteLength,
      r2Key,
      auth.userId ?? auth.tenantId,
      `tok-${crypto.randomUUID().slice(0, 8)}`,
      now,
      now,
    )
    .run();

  // Determine position: append unless explicit.
  let position = args.input.position;
  if (position === undefined || position === null) {
    const max = await ctx.db
      .prepare(`SELECT COALESCE(MAX(position), -1) as p FROM product_images WHERE product_id = ?`)
      .bind(productId)
      .first<{ p: number }>();
    position = (max?.p ?? -1) + 1;
  }

  const imageId = `IMG-${crypto.randomUUID().slice(0, 8)}`;
  await ctx.db
    .prepare(
      `INSERT INTO product_images (id, product_id, asset_id, alt_text, position) VALUES (?, ?, ?, ?, ?)`,
    )
    .bind(imageId, productId, assetId, altText ?? null, position)
    .run();

  const row = await ctx.db
    .prepare(
      `SELECT pi.*, a.public_token AS token, a.r2_key AS key
       FROM product_images pi LEFT JOIN assets a ON a.id = pi.asset_id
       WHERE pi.id = ?`,
    )
    .bind(imageId)
    .first<DbImageRow & { token: string | null; key: string | null }>();
  return mapImage(row!);
}
