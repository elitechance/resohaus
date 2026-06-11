import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { adminGuard } from './admin.guard';
import { AuthService, AuthUser } from '../services/auth.service';
import { GRAPHQL_API_URL } from '../services/graphql.tokens';

describe('adminGuard', () => {
  let auth: AuthService;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        AuthService,
        { provide: GRAPHQL_API_URL, useValue: 'http://localhost:7720/graphql' },
        {
          provide: Router,
          useValue: {
            createUrlTree: jasmine
              .createSpy('createUrlTree')
              .and.callFake((commands: unknown[], extras: unknown) => ({
                commands,
                extras,
              })),
          },
        },
      ],
    });
    auth = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
  });

  function run(state: { url: string }) {
    return TestBed.runInInjectionContext(() => adminGuard(null as never, state as never));
  }

  it('returns true when user has OWNER role', () => {
    const owner: AuthUser = {
      id: 'u1',
      tenantId: 'TENANT-RESOHAUS',
      email: 'owner@x.dev',
      roles: ['OWNER'],
    };
    auth.currentUser.set(owner);
    const result = run({ url: '/admin' });
    expect(result).toBeTrue();
  });

  it('returns true when user has STAFF role', () => {
    auth.currentUser.set({
      id: 'u2',
      tenantId: 'TENANT-RESOHAUS',
      email: 's@x.dev',
      roles: ['STAFF'],
    });
    expect(run({ url: '/admin' })).toBeTrue();
  });

  it('redirects to /login with redirect param when not logged in', () => {
    auth.currentUser.set(null);
    const result = run({ url: '/admin/products' });
    expect(result).not.toBeTrue();
    expect(router.createUrlTree).toHaveBeenCalledWith(['/login'], {
      queryParams: { redirect: '/admin/products' },
    });
  });

  it('redirects when user has only CUSTOMER role', () => {
    auth.currentUser.set({
      id: 'u3',
      tenantId: 'TENANT-RESOHAUS',
      email: 'c@x.dev',
      roles: ['CUSTOMER'],
    });
    const result = run({ url: '/admin' });
    expect(result).not.toBeTrue();
    expect(router.createUrlTree).toHaveBeenCalled();
  });
});
