import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { GRAPHQL_API_URL } from './graphql.tokens';
import { AuthService } from './auth.service';

interface GraphqlError {
  message: string;
  extensions?: Record<string, unknown>;
}

interface GraphqlResponse<T> {
  data?: T;
  errors?: GraphqlError[];
}

// Substrings that indicate the server rejected the auth header (expired JWT,
// missing/invalid token, etc.). We use a substring match because the lokal
// auth module's error messages aren't strictly typed via `extensions.code`.
const AUTH_FAIL_SIGNALS = [
  'unauthorized',
  'unauthenticated',
  'invalid token',
  'token expired',
  'jwt',
  'authentication required',
];

@Injectable({ providedIn: 'root' })
export class GraphqlService {
  private url = inject(GRAPHQL_API_URL);
  private auth = inject(AuthService);
  private router = inject(Router);

  async query<T>(doc: string, variables?: Record<string, unknown>): Promise<T> {
    return this.request<T>(doc, variables);
  }

  async mutate<T>(doc: string, variables?: Record<string, unknown>): Promise<T> {
    return this.request<T>(doc, variables);
  }

  private async request<T>(doc: string, variables?: Record<string, unknown>): Promise<T> {
    const headers: Record<string, string> = { 'content-type': 'application/json' };
    const token = this.auth.token();
    if (token) headers['authorization'] = `Bearer ${token}`;

    const res = await fetch(this.url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ query: doc, variables }),
    });

    // HTTP-level auth failure (rare but possible).
    if (res.status === 401 || res.status === 403) {
      this.handleAuthFailure();
      throw new Error(`Auth failed (${res.status})`);
    }

    const json = (await res.json()) as GraphqlResponse<T>;
    if (json.errors && json.errors.length > 0) {
      const combined = json.errors.map((e) => e.message).join('; ');
      // GraphQL-level auth failure: server returns 200 with an errors array.
      // Detect via a known signal or via `extensions.code === 'UNAUTHENTICATED'`.
      const looksLikeAuth =
        json.errors.some((e) => (e.extensions?.['code'] as string)?.toUpperCase().includes('AUTH')) ||
        AUTH_FAIL_SIGNALS.some((s) => combined.toLowerCase().includes(s));
      if (looksLikeAuth && this.auth.token()) {
        this.handleAuthFailure();
      }
      throw new Error(combined);
    }
    if (!json.data) throw new Error('GraphQL response missing data');
    return json.data;
  }

  /** Clear the stale token + bounce to /login with a redirect back. */
  private handleAuthFailure(): void {
    if (typeof window === 'undefined') return;
    const path = window.location.pathname + window.location.search;
    // Don't bounce if we're already on /login (prevents loops).
    if (path.startsWith('/login')) return;
    void this.auth.logout().then(() => {
      void this.router.navigateByUrl(`/login?redirect=${encodeURIComponent(path)}`);
    });
  }
}
