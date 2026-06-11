// Resend HTTP wrapper. Plain fetch — no SDK.

export interface EmailEnv {
  RESEND_API_KEY: string;
}

export interface SendEmailParams {
  to: string;
  subject: string;
  html: string;
  from?: string;
}

const DEFAULT_FROM = 'Resohaus Orders <orders@resohaus.co>';
const RESEND_API = 'https://api.resend.com/emails';

export async function sendEmail(
  env: EmailEnv,
  params: SendEmailParams,
): Promise<{ id: string; ok: true }> {
  const res = await fetch(RESEND_API, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: params.from ?? DEFAULT_FROM,
      to: [params.to],
      subject: params.subject,
      html: params.html,
    }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Resend ${res.status}: ${text}`);
  }
  const json = (await res.json()) as { id: string };
  return { id: json.id, ok: true };
}
