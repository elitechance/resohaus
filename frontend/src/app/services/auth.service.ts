import { Injectable, inject, signal } from '@angular/core';
import { GRAPHQL_API_URL } from './graphql.tokens';

export interface AuthUser {
  id: string;
  tenantId: string;
  email: string;
  displayName?: string | null;
  roles: string[];
}

const TENANT_ID = 'TENANT-RESOHAUS';
const TOKEN_STORAGE_KEY = 'resohaus_auth_token';
const USER_STORAGE_KEY = 'resohaus_auth_user';

interface AuthPayload {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: AuthUser;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private url = inject(GRAPHQL_API_URL);

  readonly token = signal<string | null>(this.readStored(TOKEN_STORAGE_KEY));
  readonly currentUser = signal<AuthUser | null>(this.readStoredUser());

  hasRole(role: string): boolean {
    const u = this.currentUser();
    return !!u && u.roles.includes(role);
  }

  async login(email: string, password: string): Promise<AuthUser> {
    const doc = `mutation Login($input: LoginInput!) {
      login(input: $input) {
        accessToken
        refreshToken
        expiresIn
        user { id tenantId email displayName roles }
      }
    }`;
    const data = await this.gql<{ login: AuthPayload }>(doc, {
      input: { email, password, tenantId: TENANT_ID },
    });
    this.persist(data.login.accessToken, data.login.user);
    return data.login.user;
  }

  async logout(): Promise<void> {
    // best-effort server-side logout; ignore failures
    try {
      await this.gql<{ logout: boolean }>(`mutation { logout }`);
    } catch {
      /* ignore */
    }
    this.clear();
  }

  async restore(): Promise<AuthUser | null> {
    if (!this.token()) return null;
    try {
      const data = await this.gql<{ me: AuthUser | null }>(
        `query { me { id tenantId email displayName roles } }`,
      );
      if (data.me) {
        this.currentUser.set(data.me);
        if (typeof window !== 'undefined') {
          window.sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(data.me));
        }
        return data.me;
      }
      this.clear();
      return null;
    } catch {
      this.clear();
      return null;
    }
  }

  private async gql<T>(doc: string, variables?: Record<string, unknown>): Promise<T> {
    const headers: Record<string, string> = { 'content-type': 'application/json' };
    const t = this.token();
    if (t) headers['authorization'] = `Bearer ${t}`;
    const res = await fetch(this.url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ query: doc, variables }),
    });
    const json = (await res.json()) as { data?: T; errors?: { message: string }[] };
    if (json.errors?.length) throw new Error(json.errors.map((e) => e.message).join('; '));
    if (!json.data) throw new Error('Empty GraphQL response');
    return json.data;
  }

  private persist(token: string, user: AuthUser): void {
    this.token.set(token);
    this.currentUser.set(user);
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
      window.sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    }
  }

  private clear(): void {
    this.token.set(null);
    this.currentUser.set(null);
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
      window.sessionStorage.removeItem(USER_STORAGE_KEY);
    }
  }

  private readStored(key: string): string | null {
    if (typeof window === 'undefined') return null;
    return window.sessionStorage.getItem(key);
  }

  private readStoredUser(): AuthUser | null {
    const raw = this.readStored(USER_STORAGE_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as AuthUser;
    } catch {
      return null;
    }
  }
}
