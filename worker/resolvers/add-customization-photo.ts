// addCustomizationPhoto — anonymous-friendly upload for customer customization photos.
// Accepts base64-encoded bytes inline (1 photo per cart line, capped at 2 MB).
// Creates a public asset row scoped to the customer's cart session token, puts the
// bytes to R2_STORAGE, and returns the asset id so the client can pass it to addToCart.
//
// Filename uses the `add-` Mutation prefix recognised by the lokal CLI; the GraphQL
// field is `addCustomizationPhoto`.

import type { ResolverContext } from '../lib/types';

const TENANT_ID = 'TENANT-RESOHAUS';
const MAX_BYTES = 2 * 1024 * 1024;
const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

interface UploadInput {
  sessionToken: string;
  fileName: string;
  mimeType: string;
  base64Data: string;
}

function decodeBase64(b64: string): Uint8Array {
  // Strip optional data URI prefix.
  const stripped = b64.replace(/^data:[^;]+;base64,/, '');
  const binary = atob(stripped);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

export default async function addCustomizationPhoto(
  _parent: unknown,
  args: { input: UploadInput },
  ctx: ResolverContext,
) {
  const { sessionToken, fileName, mimeType, base64Data } = args.input;
  if (!sessionToken) throw new Error('sessionToken required');
  if (!ALLOWED_MIME.includes(mimeType)) {
    throw new Error(`unsupported mime type: ${mimeType}`);
  }

  const bytes = decodeBase64(base64Data);
  if (bytes.byteLength > MAX_BYTES) {
    throw new Error(`photo too large (max ${MAX_BYTES} bytes; got ${bytes.byteLength})`);
  }

  // Make sure a cart exists for the session token — prevents unbounded uploads.
  const cart = await ctx.db
    .prepare(`SELECT id FROM carts WHERE session_token = ?`)
    .bind(sessionToken)
    .first<{ id: string }>();
  if (!cart) throw new Error('no cart for this session token; add an item first');

  const assetId = `AST-CUST-${crypto.randomUUID().slice(0, 8)}`;
  const r2Key = `cart-customization/${sessionToken}/${assetId}/${fileName}`;
  const now = new Date().toISOString();

  // R2 first; if R2 is missing in this env, surface a clear error rather than
  // a half-complete D1 row.
  const env = (ctx as unknown as { env?: { R2_STORAGE?: R2Bucket } }).env;
  if (!env?.R2_STORAGE) throw new Error('R2_STORAGE binding missing');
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
      TENANT_ID,
      fileName,
      mimeType,
      bytes.byteLength,
      r2Key,
      sessionToken,
      `tok-${crypto.randomUUID().slice(0, 8)}`,
      now,
      now,
    )
    .run();

  return { assetId, url: `/assets/download/${assetId}` };
}
