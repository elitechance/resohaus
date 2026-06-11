import type { ResolverContext } from '../lib/types';

export default async function getShopSettings(
  _parent: unknown,
  _args: Record<string, never>,
  ctx: ResolverContext,
) {
  const row = await ctx.db
    .prepare(`SELECT * FROM shop_settings WHERE id = 1`)
    .first<Record<string, unknown>>();
  if (!row) {
    // Defaults if for some reason the row was missing
    return {
      id: '1',
      shopName: 'Resohaus',
      currency: 'USD',
      taxRateBps: 1200,
      inventoryReservationTtlSeconds: 1800,
      themePrimary: '#6c6c6a',
      themeBg: '#ffffff',
      themeSurface: '#ffffff',
      themeInk: '#6c6c6a',
      supportEmail: 'support@resohaus.co',
      supportPhone: null,
      addressLine1: null,
      city: null,
      region: null,
      postal: null,
      country: 'US',
      socialInstagram: null,
      socialTiktok: null,
      socialX: null,
      heroImageUrl: null,
      heroTitle: null,
      heroTagline: null,
    };
  }
  return {
    id: '1',
    shopName: row.shop_name as string,
    currency: row.currency as string,
    taxRateBps: row.tax_rate_bps as number,
    inventoryReservationTtlSeconds: row.inventory_reservation_ttl_seconds as number,
    themePrimary: row.theme_primary as string,
    themeBg: row.theme_bg as string,
    themeSurface: row.theme_surface as string,
    themeInk: row.theme_ink as string,
    supportEmail: row.support_email as string,
    supportPhone: row.support_phone as string | null,
    addressLine1: row.address_line1 as string | null,
    city: row.city as string | null,
    region: row.region as string | null,
    postal: row.postal as string | null,
    country: row.country as string,
    socialInstagram: (row.social_instagram as string | null) ?? null,
    socialTiktok: (row.social_tiktok as string | null) ?? null,
    socialX: (row.social_x as string | null) ?? null,
    heroImageUrl: (row.hero_image_url as string | null) ?? null,
    heroTitle: (row.hero_title as string | null) ?? null,
    heroTagline: (row.hero_tagline as string | null) ?? null,
  };
}
