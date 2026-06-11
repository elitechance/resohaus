import { TestBed } from '@angular/core/testing';
import { CartService } from './cart.service';
import { GraphqlService } from './graphql.service';

describe('CartService', () => {
  let svc: CartService;
  let gql: jasmine.SpyObj<GraphqlService>;

  beforeEach(() => {
    if (typeof window !== 'undefined') localStorage.removeItem('resohaus_cart_session');
    gql = jasmine.createSpyObj<GraphqlService>('GraphqlService', ['query', 'mutate']);
    TestBed.configureTestingModule({
      providers: [
        CartService,
        { provide: GraphqlService, useValue: gql },
      ],
    });
    svc = TestBed.inject(CartService);
  });

  it('mints a session token on first access; reuses on subsequent', () => {
    const t1 = svc.sessionToken();
    const t2 = svc.sessionToken();
    expect(t1).toMatch(/^sess-/);
    expect(t2).toBe(t1);
  });

  it('refresh stores the cart in the signal', async () => {
    gql.query.and.resolveTo({
      getCart: {
        id: 'c1',
        sessionToken: 's1',
        customerId: null,
        status: 'open',
        currency: 'USD',
        items: [],
        discountCode: null,
        subtotalCents: 0,
        taxCents: 0,
        discountCents: 0,
        shippingCents: 0,
        totalCents: 0,
        reservations: [],
      },
    });
    const c = await svc.refresh();
    expect(c?.id).toBe('c1');
    expect(svc.cart()?.id).toBe('c1');
  });

  it('addToCart returns OutOfStock when server reports it', async () => {
    gql.mutate.and.resolveTo({
      addToCart: { __typename: 'OutOfStock', variantId: 'V1', available: 0, requested: 5 },
    });
    const result = await svc.addToCart('V1', 5);
    expect((result as { __typename: string }).__typename).toBe('OutOfStock');
  });

  it('lineCount sums item qtys', async () => {
    gql.mutate.and.resolveTo({
      addToCart: {
        __typename: 'Cart',
        id: 'c1',
        sessionToken: 's1',
        customerId: null,
        status: 'open',
        currency: 'USD',
        items: [
          { id: 'i1', variantId: 'v1', productSlug: 'a', productName: 'A', variantLabel: 'S', qty: 2, unitPriceCents: 100, lineTotalCents: 200, isTaxExempt: false, customizationText: null, customizationPhotoAssetId: null, customizationPhotoUrl: null },
          { id: 'i2', variantId: 'v2', productSlug: 'b', productName: 'B', variantLabel: 'M', qty: 3, unitPriceCents: 100, lineTotalCents: 300, isTaxExempt: false, customizationText: null, customizationPhotoAssetId: null, customizationPhotoUrl: null },
        ],
        discountCode: null,
        subtotalCents: 500,
        taxCents: 60,
        discountCents: 0,
        shippingCents: 0,
        totalCents: 560,
        reservations: [],
      },
    });
    await svc.addToCart('v1', 1);
    expect(svc.lineCount()).toBe(5);
    expect(svc.total()).toBe(560);
  });

  it('addToCart forwards optional customization payload', async () => {
    gql.mutate.and.resolveTo({
      addToCart: {
        __typename: 'Cart', id: 'c1', sessionToken: 's1', customerId: null, status: 'open', currency: 'USD',
        items: [], discountCode: null,
        subtotalCents: 0, taxCents: 0, discountCents: 0, shippingCents: 0, totalCents: 0,
        reservations: [],
      },
    });
    await svc.addToCart('v1', 1, { text: 'Engrave: Maya', photoAssetId: 'AST-1' });
    const [, vars] = gql.mutate.calls.mostRecent().args!;
    expect((vars as { i: { customization: { text: string; photoAssetId: string } | null } }).i.customization).toEqual({
      text: 'Engrave: Maya', photoAssetId: 'AST-1',
    });
  });

  it('addCustomizationPhoto returns the asset id from the server', async () => {
    gql.mutate.and.resolveTo({ addCustomizationPhoto: { assetId: 'AST-CUST-abc', url: '/assets/download/AST-CUST-abc' } });
    const out = await svc.addCustomizationPhoto({ fileName: 'note.png', mimeType: 'image/png', base64Data: 'data:image/png;base64,iVBOR' });
    expect(out.assetId).toBe('AST-CUST-abc');
    const [doc] = gql.mutate.calls.mostRecent().args!;
    expect(doc).toContain('addCustomizationPhoto');
  });
});
