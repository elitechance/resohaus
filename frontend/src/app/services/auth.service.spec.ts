import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth.service';
import { GRAPHQL_API_URL } from './graphql.tokens';

describe('AuthService', () => {
  let svc: AuthService;

  beforeEach(() => {
    if (typeof window !== 'undefined') {
      window.sessionStorage.clear();
    }
    TestBed.configureTestingModule({
      providers: [
        AuthService,
        { provide: GRAPHQL_API_URL, useValue: 'http://x/graphql' },
      ],
    });
    svc = TestBed.inject(AuthService);
  });

  it('starts with no user / no token', () => {
    expect(svc.currentUser()).toBeNull();
    expect(svc.token()).toBeNull();
  });

  it('hasRole returns false when not logged in', () => {
    expect(svc.hasRole('OWNER')).toBeFalse();
  });

  it('hasRole returns true for assigned role', () => {
    svc.currentUser.set({
      id: 'u1',
      tenantId: 'TENANT-RESOHAUS',
      email: 'o@x.dev',
      roles: ['OWNER'],
    });
    expect(svc.hasRole('OWNER')).toBeTrue();
    expect(svc.hasRole('STAFF')).toBeFalse();
  });
});
