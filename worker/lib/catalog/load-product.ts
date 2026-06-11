// Helpers shared by listProducts / getProduct / searchProducts to avoid duplicate
// code paths for variants/images/categories nesting.

import type { D1Database } from '@cloudflare/workers-types';
import type {
  DbProductRow,
  DbVariantRow,
  DbImageRow,
  DbCategoryRow,
} from '../types';
import { mapProduct, mapVariant, mapImage, mapCategory } from './map-rows';

export async function loadVariantsByProduct(
  db: D1Database,
  productIds: string[],
): Promise<Map<string, DbVariantRow[]>> {
  const map = new Map<string, DbVariantRow[]>();
  if (productIds.length === 0) return map;
  const placeholders = productIds.map(() => '?').join(',');
  const { results } = await db
    .prepare(`SELECT * FROM product_variants WHERE product_id IN (${placeholders}) ORDER BY option_label`)
    .bind(...productIds)
    .all<DbVariantRow>();
  for (const r of results ?? []) {
    if (!map.has(r.product_id)) map.set(r.product_id, []);
    map.get(r.product_id)!.push(r);
  }
  return map;
}

export async function loadImagesByProduct(
  db: D1Database,
  productIds: string[],
): Promise<Map<string, Array<DbImageRow & { token: string | null; key: string | null }>>> {
  const map = new Map<string, Array<DbImageRow & { token: string | null; key: string | null }>>();
  if (productIds.length === 0) return map;
  const placeholders = productIds.map(() => '?').join(',');
  const { results } = await db
    .prepare(
      `SELECT pi.*, a.public_token AS token, a.r2_key AS key
       FROM product_images pi
       LEFT JOIN assets a ON a.id = pi.asset_id
       WHERE pi.product_id IN (${placeholders})
       ORDER BY pi.position`,
    )
    .bind(...productIds)
    .all<DbImageRow & { token: string | null; key: string | null }>();
  for (const r of results ?? []) {
    if (!map.has(r.product_id)) map.set(r.product_id, []);
    map.get(r.product_id)!.push(r);
  }
  return map;
}

export async function loadCategoriesByProduct(
  db: D1Database,
  productIds: string[],
): Promise<Map<string, DbCategoryRow[]>> {
  const map = new Map<string, DbCategoryRow[]>();
  if (productIds.length === 0) return map;
  const placeholders = productIds.map(() => '?').join(',');
  const { results } = await db
    .prepare(
      `SELECT pc.*, pca.product_id AS _product_id
       FROM product_category_assignments pca
       JOIN product_categories pc ON pc.id = pca.category_id
       WHERE pca.product_id IN (${placeholders})
       ORDER BY pc.sort_order`,
    )
    .bind(...productIds)
    .all<DbCategoryRow & { _product_id: string }>();
  for (const r of results ?? []) {
    if (!map.has(r._product_id)) map.set(r._product_id, []);
    map.get(r._product_id)!.push(r);
  }
  return map;
}

export async function decorateProducts(db: D1Database, rows: DbProductRow[]) {
  const ids = rows.map((r) => r.id);
  const [variants, images, categories] = await Promise.all([
    loadVariantsByProduct(db, ids),
    loadImagesByProduct(db, ids),
    loadCategoriesByProduct(db, ids),
  ]);
  return rows.map((row) => ({
    ...mapProduct(row),
    variants: (variants.get(row.id) ?? []).map(mapVariant),
    images: (images.get(row.id) ?? []).map(mapImage),
    categories: (categories.get(row.id) ?? []).map(mapCategory),
  }));
}
