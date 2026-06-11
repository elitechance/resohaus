import { TestBed } from '@angular/core/testing';
import { OrdersService } from './orders.service';
import { GraphqlService } from './graphql.service';

describe('OrdersService', () => {
  let svc: OrdersService;
  let gql: jasmine.SpyObj<GraphqlService>;

  beforeEach(() => {
    gql = jasmine.createSpyObj<GraphqlService>('GraphqlService', ['query', 'mutate']);
    TestBed.configureTestingModule({
      providers: [
        OrdersService,
        { provide: GraphqlService, useValue: gql },
      ],
    });
    svc = TestBed.inject(OrdersService);
  });

  it('listMyOrders calls listMyOrders query', async () => {
    gql.query.and.resolveTo({ listMyOrders: [] });
    await svc.listMyOrders();
    const [doc] = gql.query.calls.mostRecent().args!;
    expect(doc).toContain('listMyOrders');
  });

  it('getOrderByNumber forwards both args', async () => {
    gql.query.and.resolveTo({ getOrderByNumber: null });
    await svc.getOrderByNumber('RH-000001', 'a@b.c');
    const [, vars] = gql.query.calls.mostRecent().args!;
    expect(vars).toEqual({ n: 'RH-000001', e: 'a@b.c' });
  });

  it('adminUpdateOrderStatus forwards id + input', async () => {
    gql.mutate.and.resolveTo({ adminUpdateOrderStatus: { id: 'x' } });
    await svc.adminUpdateOrderStatus('ORD-1', { status: 'shipped', trackingNumber: 'T1' });
    const [doc, vars] = gql.mutate.calls.mostRecent().args!;
    expect(doc).toContain('adminUpdateOrderStatus');
    expect((vars as { id: string; i: { status: string } }).id).toBe('ORD-1');
    expect((vars as { id: string; i: { status: string } }).i.status).toBe('shipped');
  });

  it('createRefundOnOrder forwards amount + reason', async () => {
    gql.mutate.and.resolveTo({ createRefundOnOrder: { id: 'x' } });
    await svc.createRefundOnOrder('ORD-1', { amountCents: 50000, reason: 'customer' });
    const [, vars] = gql.mutate.calls.mostRecent().args!;
    expect((vars as { id: string; i: { amountCents: number } }).i.amountCents).toBe(50000);
  });
});
