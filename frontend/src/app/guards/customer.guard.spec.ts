import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { customerGuard } from './customer.guard';
import { AuthService } from '../services/auth.service';
import { GRAPHQL_API_URL } from '../services/graphql.tokens';

describe('customerGuard', () => {
  let auth: AuthService;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        AuthService,
        { provide: GRAPHQL_API_URL, useValue: 'http://x/graphql' },
        {
          provide: Router,
          useValue: {
            createUrlTree: jasmine.createSpy('createUrlTree').and.callFake((commands: unknown[], extras: unknown) => ({ commands, extras })),
          },
        },
      ],
    });
    auth = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
  });

  function run(state: { url: string }) {
    return TestBed.runInInjectionContext(() => customerGuard(null as never, state as never));
  }

  it('returns true when user is logged in (any role)', () => {
    auth.currentUser.set({ id: 'u', tenantId: 'T', email: 'c@x', roles: ['CUSTOMER'] });
    expect(run({ url: '/account' })).toBeTrue();
  });

  it('redirects to /login when not logged in', () => {
    auth.currentUser.set(null);
    const result = run({ url: '/account/orders' });
    expect(result).not.toBeTrue();
    expect(router.createUrlTree).toHaveBeenCalledWith(['/login'], {
      queryParams: { redirect: '/account/orders' },
    });
  });
});
