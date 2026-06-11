import { Injectable, inject } from '@angular/core';
import { GraphqlService } from './graphql.service';

export interface DiscountCode {
  id: string;
  code: string;
  type: 'percent' | 'fixed';
  value: number;
  usageLimit: number | null;
  usedCount: number;
  expiresAt: string | null;
  createdAt: string;
}

export interface ShippingMethod {
  id: string;
  name: string;
  priceCents: number;
  conditions: string | null;
  isActive: boolean;
}

export interface ShopSettings {
  id: string;
  shopName: string;
  currency: string;
  taxRateBps: number;
  inventoryReservationTtlSeconds: number;
  themePrimary: string;
  themeBg: string;
  themeSurface: string;
  themeInk: string;
  supportEmail: string;
  supportPhone: string | null;
  addressLine1: string | null;
  city: string | null;
  region: string | null;
  postal: string | null;
  country: string;
  socialInstagram: string | null;
  socialTiktok: string | null;
  socialX: string | null;
  heroImageUrl: string | null;
  heroTitle: string | null;
  heroTagline: string | null;
}

const DC_FIELDS = `id code type value usageLimit usedCount expiresAt createdAt`;
const SM_FIELDS = `id name priceCents conditions isActive`;
const SS_FIELDS = `id shopName currency taxRateBps inventoryReservationTtlSeconds themePrimary themeBg themeSurface themeInk supportEmail supportPhone addressLine1 city region postal country socialInstagram socialTiktok socialX heroImageUrl heroTitle heroTagline`;

@Injectable({ providedIn: 'root' })
export class PolishService {
  private gql = inject(GraphqlService);

  // Discount codes
  async listDiscountCodes(active?: boolean): Promise<DiscountCode[]> {
    const data = await this.gql.query<{ adminListDiscountCodes: DiscountCode[] }>(
      `query L($a: Boolean) { adminListDiscountCodes(active: $a) { ${DC_FIELDS} } }`,
      { a: active ?? null },
    );
    return data.adminListDiscountCodes;
  }

  async createDiscountCode(input: { code: string; type: 'percent' | 'fixed'; value: number; usageLimit?: number; expiresAt?: string }): Promise<DiscountCode> {
    const data = await this.gql.mutate<{ adminCreateDiscountCode: DiscountCode }>(
      `mutation C($i: AdminCreateDiscountInput!) { adminCreateDiscountCode(input: $i) { ${DC_FIELDS} } }`,
      { i: input },
    );
    return data.adminCreateDiscountCode;
  }

  async updateDiscountCode(id: string, input: { value?: number; usageLimit?: number | null; expiresAt?: string | null }): Promise<DiscountCode> {
    const data = await this.gql.mutate<{ adminUpdateDiscountCode: DiscountCode }>(
      `mutation U($id: ID!, $i: AdminUpdateDiscountInput!) { adminUpdateDiscountCode(id: $id, input: $i) { ${DC_FIELDS} } }`,
      { id, i: input },
    );
    return data.adminUpdateDiscountCode;
  }

  async removeDiscountCode(id: string): Promise<boolean> {
    const data = await this.gql.mutate<{ adminRemoveDiscountCode: boolean }>(
      `mutation R($id: ID!) { adminRemoveDiscountCode(id: $id) }`,
      { id },
    );
    return data.adminRemoveDiscountCode;
  }

  // Shipping
  async listShippingMethods(): Promise<ShippingMethod[]> {
    const data = await this.gql.query<{ adminListShippingMethods: ShippingMethod[] }>(
      `query { adminListShippingMethods { ${SM_FIELDS} } }`,
    );
    return data.adminListShippingMethods;
  }

  async listApplicableShippingMethods(sessionToken: string): Promise<ShippingMethod[]> {
    const data = await this.gql.query<{ listApplicableShippingMethods: ShippingMethod[] }>(
      `query L($t: String!) { listApplicableShippingMethods(sessionToken: $t) { ${SM_FIELDS} } }`,
      { t: sessionToken },
    );
    return data.listApplicableShippingMethods;
  }

  async createShippingMethod(input: { name: string; priceCents: number; conditionsJson?: string; isActive?: boolean }): Promise<ShippingMethod> {
    const data = await this.gql.mutate<{ adminCreateShippingMethod: ShippingMethod }>(
      `mutation C($i: AdminUpsertShippingMethodInput!) { adminCreateShippingMethod(input: $i) { ${SM_FIELDS} } }`,
      { i: input },
    );
    return data.adminCreateShippingMethod;
  }

  async updateShippingMethod(id: string, input: { name?: string; priceCents?: number; conditionsJson?: string | null; isActive?: boolean }): Promise<ShippingMethod> {
    const data = await this.gql.mutate<{ adminUpdateShippingMethod: ShippingMethod }>(
      `mutation U($id: ID!, $i: AdminUpsertShippingMethodInput!) { adminUpdateShippingMethod(id: $id, input: $i) { ${SM_FIELDS} } }`,
      { id, i: input },
    );
    return data.adminUpdateShippingMethod;
  }

  async removeShippingMethod(id: string): Promise<boolean> {
    const data = await this.gql.mutate<{ adminRemoveShippingMethod: boolean }>(
      `mutation R($id: ID!) { adminRemoveShippingMethod(id: $id) }`,
      { id },
    );
    return data.adminRemoveShippingMethod;
  }

  // Settings
  async getSettings(): Promise<ShopSettings> {
    const data = await this.gql.query<{ getShopSettings: ShopSettings }>(
      `query { getShopSettings { ${SS_FIELDS} } }`,
    );
    return data.getShopSettings;
  }

  async updateSettings(input: Partial<Omit<ShopSettings, 'id' | 'currency'>>): Promise<ShopSettings> {
    const data = await this.gql.mutate<{ adminUpdateShopSettings: ShopSettings }>(
      `mutation U($i: AdminUpdateShopSettingsInput!) { adminUpdateShopSettings(input: $i) { ${SS_FIELDS} } }`,
      { i: input },
    );
    return data.adminUpdateShopSettings;
  }
}
