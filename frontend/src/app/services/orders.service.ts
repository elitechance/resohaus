import { Injectable, inject } from '@angular/core';
import { GraphqlService } from './graphql.service';

export interface OrderItem {
  id: string;
  variantId: string;
  productName: string;
  variantLabel: string;
  qty: number;
  unitPriceCents: number;
  lineTotalCents: number;
  customizationText: string | null;
  customizationPhotoAssetId: string | null;
  customizationPhotoUrl: string | null;
}

export interface OrderEvent {
  id: string;
  type: string;
  payload: string | null;
  createdBy: string | null;
  createdAt: string;
}

export interface OrderAddress {
  line1: string;
  line2?: string | null;
  city: string;
  region?: string | null;
  postal: string;
  country: string;
}

export interface Order {
  id: string;
  number: string;
  status: string;
  customerEmail: string | null;
  subtotalCents: number;
  taxCents: number;
  shippingCents: number;
  discountCents: number;
  totalCents: number;
  refundedAmountCents: number;
  currency: string;
  stripePaymentIntentId: string | null;
  shippingAddress: OrderAddress | null;
  items: OrderItem[];
  events: OrderEvent[];
  createdAt: string;
  updatedAt: string;
}

export interface Address {
  id: string;
  customerId: string;
  kind: 'shipping' | 'billing';
  line1: string;
  line2: string | null;
  city: string;
  region: string | null;
  postal: string;
  country: string;
  isDefault: boolean;
}

const ORDER_FIELDS = `
  id number status customerEmail subtotalCents taxCents shippingCents discountCents totalCents
  refundedAmountCents currency stripePaymentIntentId
  shippingAddress { line1 line2 city region postal country }
  items { id variantId productName variantLabel qty unitPriceCents lineTotalCents customizationText customizationPhotoAssetId customizationPhotoUrl }
  events { id type payload createdBy createdAt }
  createdAt updatedAt
`;

const ADDRESS_FIELDS = `id customerId kind line1 line2 city region postal country isDefault`;

@Injectable({ providedIn: 'root' })
export class OrdersService {
  private gql = inject(GraphqlService);

  // --- Customer ---

  async listMyOrders(): Promise<Order[]> {
    const data = await this.gql.query<{ listMyOrders: Order[] }>(
      `query { listMyOrders { ${ORDER_FIELDS} } }`,
    );
    return data.listMyOrders;
  }

  async getMyOrder(id: string): Promise<Order | null> {
    const data = await this.gql.query<{ getMyOrder: Order | null }>(
      `query G($id: ID!) { getMyOrder(id: $id) { ${ORDER_FIELDS} } }`,
      { id },
    );
    return data.getMyOrder;
  }

  async getOrderByNumber(number: string, email?: string): Promise<Order | null> {
    const data = await this.gql.query<{ getOrderByNumber: Order | null }>(
      `query G($n: String!, $e: String) { getOrderByNumber(number: $n, email: $e) { ${ORDER_FIELDS} } }`,
      { n: number, e: email ?? null },
    );
    return data.getOrderByNumber;
  }

  // --- Addresses ---

  async listMyAddresses(): Promise<Address[]> {
    const data = await this.gql.query<{ listMyAddresses: Address[] }>(
      `query { listMyAddresses { ${ADDRESS_FIELDS} } }`,
    );
    return data.listMyAddresses;
  }

  async createAddress(input: Omit<Address, 'id' | 'customerId'>): Promise<Address> {
    const data = await this.gql.mutate<{ createAddress: Address }>(
      `mutation C($i: AddressInput!) { createAddress(input: $i) { ${ADDRESS_FIELDS} } }`,
      { i: input },
    );
    return data.createAddress;
  }

  async updateAddress(id: string, input: Partial<Address>): Promise<Address> {
    const data = await this.gql.mutate<{ updateAddress: Address }>(
      `mutation U($id: ID!, $i: AddressInput!) { updateAddress(id: $id, input: $i) { ${ADDRESS_FIELDS} } }`,
      { id, i: input },
    );
    return data.updateAddress;
  }

  async removeAddress(id: string): Promise<boolean> {
    const data = await this.gql.mutate<{ removeAddress: boolean }>(
      `mutation R($id: ID!) { removeAddress(id: $id) }`,
      { id },
    );
    return data.removeAddress;
  }

  // --- Admin ---

  async adminListOrders(opts?: { status?: string[]; q?: string }): Promise<Order[]> {
    const data = await this.gql.query<{ adminListOrders: Order[] }>(
      `query L($s: [String!], $q: String) { adminListOrders(status: $s, q: $q) { ${ORDER_FIELDS} } }`,
      { s: opts?.status ?? null, q: opts?.q ?? null },
    );
    return data.adminListOrders;
  }

  async adminGetOrder(id: string): Promise<Order | null> {
    const data = await this.gql.query<{ adminGetOrder: Order | null }>(
      `query G($id: ID!) { adminGetOrder(id: $id) { ${ORDER_FIELDS} } }`,
      { id },
    );
    return data.adminGetOrder;
  }

  async adminUpdateOrderStatus(id: string, input: { status: string; trackingNumber?: string; trackingCarrier?: string; note?: string }): Promise<Order> {
    const data = await this.gql.mutate<{ adminUpdateOrderStatus: Order }>(
      `mutation U($id: ID!, $i: AdminUpdateOrderStatusInput!) { adminUpdateOrderStatus(id: $id, input: $i) { ${ORDER_FIELDS} } }`,
      { id, i: input },
    );
    return data.adminUpdateOrderStatus;
  }

  async createRefundOnOrder(id: string, input: { amountCents?: number; reason?: string }): Promise<Order> {
    const data = await this.gql.mutate<{ createRefundOnOrder: Order }>(
      `mutation R($id: ID!, $i: AdminRefundOrderInput!) { createRefundOnOrder(id: $id, input: $i) { ${ORDER_FIELDS} } }`,
      { id, i: input },
    );
    return data.createRefundOnOrder;
  }
}
