import type {
  DbProductRow,
  DbVariantRow,
  DbImageRow,
  DbCategoryRow,
  DbAssetRow,
} from '../types';

export function mapProduct(row: DbProductRow) {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    slug: row.slug,
    name: row.name,
    tagline: row.tagline,
    description: row.description,
    status: row.status,
    basePriceCents: row.base_price_cents,
    currency: row.currency,
    isTaxExempt: row.is_tax_exempt === 1,
    customizationTextEnabled: row.customization_text_enabled === 1,
    customizationPhotoEnabled: row.customization_photo_enabled === 1,
    // Derived legacy alias: customizable iff at least one mode is on.
    isCustomizable:
      row.customization_text_enabled === 1 || row.customization_photo_enabled === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapVariant(row: DbVariantRow) {
  return {
    id: row.id,
    productId: row.product_id,
    sku: row.sku,
    optionLabel: row.option_label,
    priceCents: row.price_cents,
    weightG: row.weight_g,
    createdAt: row.created_at,
  };
}

export function mapImage(row: DbImageRow & { token?: string | null; key?: string | null }) {
  // The lokal CLI's auto-generated worker entry exposes public assets at
  // `/assets/download/<asset_id>`; the route reads `is_public=1` from D1, no
  // token is required at request time. We use public_token's presence as the
  // signal that the asset has been made public.
  const url = row.token && row.key ? `/assets/download/${row.asset_id}` : null;
  return {
    id: row.id,
    productId: row.product_id,
    assetId: row.asset_id,
    altText: row.alt_text,
    position: row.position,
    url,
  };
}

export function mapCategory(row: DbCategoryRow) {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    parentId: row.parent_id,
    slug: row.slug,
    name: row.name,
    sortOrder: row.sort_order,
    imageUrl: row.image_url ?? null,
  };
}
