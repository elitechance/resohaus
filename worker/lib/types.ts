// Shared types for resolvers.

export interface AuthContext {
  userId: string;
  tenantId: string;
  roles: string[];
}

export interface WorkerEnv {
  DB: D1Database;
  R2_STORAGE?: R2Bucket;
  R2_ASSETS?: R2Bucket;
  ENVIRONMENT?: string;
  JWT_SECRET?: string;
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  RESEND_API_KEY?: string;
  [key: string]: unknown;
}

export interface ResolverContext {
  env: WorkerEnv;
  db: D1Database;
  auth: AuthContext;
  request?: Request;
}

export type DbProductRow = {
  id: string;
  tenant_id: string;
  slug: string;
  name: string;
  tagline: string | null;
  description: string | null;
  status: 'draft' | 'active' | 'archived';
  base_price_cents: number;
  currency: string;
  is_tax_exempt: number;
  is_customizable: number;
  customization_text_enabled: number;
  customization_photo_enabled: number;
  created_at: string;
  updated_at: string;
};

export type DbVariantRow = {
  id: string;
  product_id: string;
  sku: string;
  option_label: string;
  price_cents: number;
  weight_g: number | null;
  created_at: string;
};

export type DbImageRow = {
  id: string;
  product_id: string;
  asset_id: string;
  alt_text: string | null;
  position: number;
  created_at: string;
};

export type DbCategoryRow = {
  id: string;
  tenant_id: string;
  parent_id: string | null;
  slug: string;
  name: string;
  sort_order: number;
  image_url: string | null;
  created_at: string;
  updated_at: string;
};

export type DbAssetRow = {
  id: string;
  tenant_id: string;
  r2_key: string;
  is_public: number;
  public_token: string | null;
  status: string;
};
