// Programmatic login helper — hits the GraphQL login mutation directly,
// then sets the token + user into sessionStorage so the SPA picks it up.

import { Page, request } from '@playwright/test';

const GRAPHQL_URL = 'http://127.0.0.1:7720/graphql';

export async function login(page: Page, email: string, password: string): Promise<void> {
  const ctx = await request.newContext();
  const res = await ctx.post(GRAPHQL_URL, {
    headers: { 'content-type': 'application/json' },
    data: {
      query: `mutation L($i: LoginInput!) {
        login(input: $i) {
          accessToken
          user { id tenantId email displayName roles }
        }
      }`,
      variables: { i: { email, password, tenantId: 'TENANT-RESOHAUS' } },
    },
  });
  const body = (await res.json()) as {
    data?: { login: { accessToken: string; user: unknown } };
    errors?: { message: string }[];
  };
  if (body.errors?.length) {
    throw new Error(`Login failed: ${body.errors.map((e) => e.message).join('; ')}`);
  }
  if (!body.data) throw new Error('Login returned no data');

  // Stash before any navigation. Playwright's storageState would also work,
  // but inline init is simpler for these specs.
  await page.addInitScript((data) => {
    sessionStorage.setItem('resohaus_auth_token', data.token);
    sessionStorage.setItem('resohaus_auth_user', JSON.stringify(data.user));
  }, { token: body.data.login.accessToken, user: body.data.login.user });
}

export async function logout(page: Page): Promise<void> {
  await page.addInitScript(() => {
    sessionStorage.clear();
    localStorage.removeItem('resohaus_cart_session');
  });
}
