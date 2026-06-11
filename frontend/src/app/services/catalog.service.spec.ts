import { TestBed } from '@angular/core/testing';
import { CatalogService } from './catalog.service';
import { GraphqlService } from './graphql.service';

describe('CatalogService', () => {
  let svc: CatalogService;
  let gql: jasmine.SpyObj<GraphqlService>;

  beforeEach(() => {
    gql = jasmine.createSpyObj<GraphqlService>('GraphqlService', ['query', 'mutate']);
    TestBed.configureTestingModule({
      providers: [
        CatalogService,
        { provide: GraphqlService, useValue: gql },
      ],
    });
    svc = TestBed.inject(CatalogService);
  });

  it('listProducts forwards categoryId + status', async () => {
    gql.query.and.resolveTo({ listProducts: [] });
    await svc.listProducts({ categoryId: 'CAT-1', status: 'active' });
    expect(gql.query).toHaveBeenCalled();
    const [, vars] = gql.query.calls.mostRecent().args;
    expect(vars).toEqual({ c: 'CAT-1', s: 'active' });
  });

  it('adminCreateProduct forwards input under "i" var', async () => {
    gql.mutate.and.resolveTo({ adminCreateProduct: { id: 'PRD-X' } });
    await svc.adminCreateProduct({ slug: 'x', name: 'X', basePriceCents: 100 });
    const [, vars] = gql.mutate.calls.mostRecent().args!;
    expect((vars as { i: { slug: string } }).i.slug).toBe('x');
  });

  it('adminAttachProductImage uses input shape', async () => {
    gql.mutate.and.resolveTo({ adminAttachProductImage: { id: 'IMG-1' } });
    await svc.adminAttachProductImage({ productId: 'P', assetId: 'A' });
    const [doc] = gql.mutate.calls.mostRecent().args!;
    expect(doc).toContain('AttachProductImageInput');
  });
});
