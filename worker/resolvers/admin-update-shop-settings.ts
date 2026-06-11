import type { ResolverContext } from '../lib/types';
import { requireOwner } from '../lib/auth/require';
import getShopSettings from './get-shop-settings';

interface Input {
  shopName?: string;
  taxRateBps?: number;
  inventoryReservationTtlSeconds?: number;
  themePrimary?: string;
  themeBg?: string;
  themeSurface?: string;
  themeInk?: string;
  supportEmail?: string;
  supportPhone?: string | null;
  addressLine1?: string | null;
  city?: string | null;
  region?: string | null;
  postal?: string | null;
  country?: string;
  socialInstagram?: string | null;
  socialTiktok?: string | null;
  socialX?: string | null;
  heroImageUrl?: string | null;
  heroTitle?: string | null;
  heroTagline?: string | null;
}

const HEX_RE = /^#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/;

export default async function adminUpdateShopSettings(
  _parent: unknown,
  args: { input: Input },
  ctx: ResolverContext,
) {
  requireOwner(ctx);

  if (args.input.taxRateBps !== undefined && (args.input.taxRateBps < 0 || args.input.taxRateBps > 10000)) {
    throw new Error('taxRateBps must be 0-10000');
  }
  if (args.input.inventoryReservationTtlSeconds !== undefined &&
      (args.input.inventoryReservationTtlSeconds < 60 || args.input.inventoryReservationTtlSeconds > 86400)) {
    throw new Error('TTL must be between 60 and 86400 seconds');
  }
  for (const key of ['themePrimary', 'themeBg', 'themeSurface', 'themeInk'] as const) {
    const v = args.input[key];
    if (v !== undefined && !HEX_RE.test(v)) {
      throw new Error(`${key} must be a hex colour like #rrggbb`);
    }
  }

  const map: Record<string, [string, unknown]> = {
    shopName: ['shop_name', args.input.shopName],
    taxRateBps: ['tax_rate_bps', args.input.taxRateBps],
    inventoryReservationTtlSeconds: ['inventory_reservation_ttl_seconds', args.input.inventoryReservationTtlSeconds],
    themePrimary: ['theme_primary', args.input.themePrimary],
    themeBg: ['theme_bg', args.input.themeBg],
    themeSurface: ['theme_surface', args.input.themeSurface],
    themeInk: ['theme_ink', args.input.themeInk],
    supportEmail: ['support_email', args.input.supportEmail],
    supportPhone: ['support_phone', args.input.supportPhone],
    addressLine1: ['address_line1', args.input.addressLine1],
    city: ['city', args.input.city],
    region: ['region', args.input.region],
    postal: ['postal', args.input.postal],
    country: ['country', args.input.country],
    socialInstagram: ['social_instagram', args.input.socialInstagram],
    socialTiktok: ['social_tiktok', args.input.socialTiktok],
    socialX: ['social_x', args.input.socialX],
    heroImageUrl: ['hero_image_url', args.input.heroImageUrl],
    heroTitle: ['hero_title', args.input.heroTitle],
    heroTagline: ['hero_tagline', args.input.heroTagline],
  };

  const sets: string[] = [];
  const params: unknown[] = [];
  for (const k of Object.keys(map)) {
    const [col, val] = map[k];
    if (val !== undefined) {
      sets.push(`${col} = ?`);
      params.push(val);
    }
  }
  if (sets.length > 0) {
    sets.push(`updated_at = ?`);
    params.push(new Date().toISOString());
    await ctx.db.prepare(`UPDATE shop_settings SET ${sets.join(', ')} WHERE id = 1`).bind(...params).run();
  }
  return getShopSettings(null, {}, ctx);
}
