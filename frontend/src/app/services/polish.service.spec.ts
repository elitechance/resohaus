import { TestBed } from '@angular/core/testing';
import { PolishService } from './polish.service';
import { GraphqlService } from './graphql.service';

describe('PolishService', () => {
  let svc: PolishService;
  let gql: jasmine.SpyObj<GraphqlService>;

  beforeEach(() => {
    gql = jasmine.createSpyObj<GraphqlService>('GraphqlService', ['query', 'mutate']);
    TestBed.configureTestingModule({
      providers: [PolishService, { provide: GraphqlService, useValue: gql }],
    });
    svc = TestBed.inject(PolishService);
  });

  it('listDiscountCodes passes active filter', async () => {
    gql.query.and.resolveTo({ adminListDiscountCodes: [] });
    await svc.listDiscountCodes(true);
    const [doc, vars] = gql.query.calls.mostRecent().args!;
    expect(doc).toContain('adminListDiscountCodes');
    expect((vars as { a: boolean | null }).a).toBe(true);
  });

  it('createDiscountCode wraps input', async () => {
    gql.mutate.and.resolveTo({ adminCreateDiscountCode: { id: 'd1', code: 'X' } });
    await svc.createDiscountCode({ code: 'SAVE10', type: 'percent', value: 10 });
    const [, vars] = gql.mutate.calls.mostRecent().args!;
    expect((vars as { i: { code: string } }).i.code).toBe('SAVE10');
  });

  it('listShippingMethods queries adminListShippingMethods', async () => {
    gql.query.and.resolveTo({ adminListShippingMethods: [] });
    await svc.listShippingMethods();
    expect(gql.query.calls.mostRecent().args[0]).toContain('adminListShippingMethods');
  });

  it('listApplicableShippingMethods passes session token', async () => {
    gql.query.and.resolveTo({ listApplicableShippingMethods: [] });
    await svc.listApplicableShippingMethods('sess-abc');
    const [, vars] = gql.query.calls.mostRecent().args!;
    expect((vars as { t: string }).t).toBe('sess-abc');
  });

  it('updateSettings sends mutation', async () => {
    gql.mutate.and.resolveTo({
      adminUpdateShopSettings: {
        id: '1', shopName: 'r', currency: 'USD', taxRateBps: 0, inventoryReservationTtlSeconds: 900,
        themePrimary: '#000', themeBg: '#fff', themeSurface: '#fff', themeInk: '#000',
        supportEmail: 'a@b.c', supportPhone: null, addressLine1: null, city: null, region: null, postal: null, country: 'PH',
      },
    });
    await svc.updateSettings({ taxRateBps: 1500 });
    const [doc, vars] = gql.mutate.calls.mostRecent().args!;
    expect(doc).toContain('adminUpdateShopSettings');
    expect((vars as { i: { taxRateBps: number } }).i.taxRateBps).toBe(1500);
  });
});
