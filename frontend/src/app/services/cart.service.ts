import { Injectable, computed, inject, signal } from '@angular/core';
import { GraphqlService } from './graphql.service';

export interface CartItem {
  id: string;
  variantId: string;
  productSlug: string;
  productName: string;
  variantLabel: string;
  qty: number;
  unitPriceCents: number;
  lineTotalCents: number;
  isTaxExempt: boolean;
  customizationText: string | null;
  customizationPhotoAssetId: string | null;
  customizationPhotoUrl: string | null;
}

export interface CustomizationInput {
  text: string;
  photoAssetId?: string;
}

export interface Cart {
  id: string;
  sessionToken: string;
  customerId: string | null;
  status: string;
  currency: string;
  items: CartItem[];
  discountCode: { id: string; code: string; type: string; value: number } | null;
  subtotalCents: number;
  taxCents: number;
  discountCents: number;
  shippingCents: number;
  totalCents: number;
  reservations: { variantId: string; qty: number; expiresAt: string }[];
}

const SESSION_KEY = 'resohaus_cart_session';

const CART_FIELDS = `
  id sessionToken customerId status currency
  subtotalCents taxCents discountCents shippingCents totalCents
  items {
    id variantId productSlug productName variantLabel qty unitPriceCents lineTotalCents isTaxExempt
    customizationText customizationPhotoAssetId customizationPhotoUrl
  }
  discountCode { id code type value }
  reservations { variantId qty expiresAt }
`;

@Injectable({ providedIn: 'root' })
export class CartService {
  private gql = inject(GraphqlService);

  readonly cart = signal<Cart | null>(null);
  readonly lineCount = computed(() => this.cart()?.items.reduce((s, i) => s + i.qty, 0) ?? 0);
  readonly total = computed(() => this.cart()?.totalCents ?? 0);

  sessionToken(): string {
    if (typeof window === 'undefined') return 'ssr';
    let t = window.localStorage.getItem(SESSION_KEY);
    if (!t) {
      t = `sess-${crypto.randomUUID()}`;
      window.localStorage.setItem(SESSION_KEY, t);
    }
    return t;
  }

  async refresh(): Promise<Cart | null> {
    const data = await this.gql.query<{ getCart: Cart | null }>(
      `query G($t: String!) { getCart(sessionToken: $t) { ${CART_FIELDS} } }`,
      { t: this.sessionToken() },
    );
    this.cart.set(data.getCart);
    return data.getCart;
  }

  async addToCart(
    variantId: string,
    qty: number,
    customization?: CustomizationInput,
  ): Promise<Cart | { __typename: 'OutOfStock'; available: number; requested: number }> {
    const data = await this.gql.mutate<{
      addToCart:
        | (Cart & { __typename: 'Cart' })
        | { __typename: 'OutOfStock'; variantId: string; available: number; requested: number };
    }>(
      `mutation A($i: AddToCartInput!) {
        addToCart(input: $i) {
          __typename
          ... on Cart { ${CART_FIELDS} }
          ... on OutOfStock { variantId available requested }
        }
      }`,
      { i: { sessionToken: this.sessionToken(), variantId, qty, customization: customization ?? null } },
    );
    if (data.addToCart.__typename === 'Cart') {
      this.cart.set(data.addToCart);
      return data.addToCart;
    }
    return data.addToCart;
  }

  async addCustomizationPhoto(input: { fileName: string; mimeType: string; base64Data: string }): Promise<{ assetId: string; url: string }> {
    const data = await this.gql.mutate<{ addCustomizationPhoto: { assetId: string; url: string } }>(
      `mutation P($i: AddCustomizationPhotoInput!) { addCustomizationPhoto(input: $i) { assetId url } }`,
      { i: { sessionToken: this.sessionToken(), ...input } },
    );
    return data.addCustomizationPhoto;
  }

  async updateCartItem(itemId: string, qty: number): Promise<Cart | null> {
    const data = await this.gql.mutate<{ updateCartItem: Cart }>(
      `mutation U($i: UpdateCartItemInput!) { updateCartItem(input: $i) { ${CART_FIELDS} } }`,
      { i: { sessionToken: this.sessionToken(), itemId, qty } },
    );
    this.cart.set(data.updateCartItem);
    return data.updateCartItem;
  }

  async removeCartItem(itemId: string): Promise<Cart | null> {
    const data = await this.gql.mutate<{ removeCartItem: Cart }>(
      `mutation R($i: RemoveCartItemInput!) { removeCartItem(input: $i) { ${CART_FIELDS} } }`,
      { i: { sessionToken: this.sessionToken(), itemId } },
    );
    this.cart.set(data.removeCartItem);
    return data.removeCartItem;
  }

  async addCartDiscount(code: string): Promise<Cart> {
    const data = await this.gql.mutate<{ addCartDiscount: Cart }>(
      `mutation A($i: AddCartDiscountInput!) { addCartDiscount(input: $i) { ${CART_FIELDS} } }`,
      { i: { sessionToken: this.sessionToken(), code } },
    );
    this.cart.set(data.addCartDiscount);
    return data.addCartDiscount;
  }

  async createCheckoutSession(input: {
    customerEmail: string;
    shippingAddress: {
      line1: string;
      line2?: string | null;
      city: string;
      region?: string | null;
      postal: string;
      country: string;
    };
  }): Promise<{ id: string; url: string }> {
    const data = await this.gql.mutate<{ createCheckoutSession: { id: string; url: string } }>(
      `mutation C($i: CreateCheckoutSessionInput!) { createCheckoutSession(input: $i) { id url } }`,
      { i: { sessionToken: this.sessionToken(), ...input } },
    );
    return data.createCheckoutSession;
  }
}
