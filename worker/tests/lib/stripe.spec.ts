import { describe, it, expect } from 'vitest';
import { computeStripeSignature, verifyWebhookSignature } from '../../lib/stripe';

const SECRET = 'whsec_test_dummy';

describe('verifyWebhookSignature', () => {
  it('accepts a valid signature within tolerance', async () => {
    const body = JSON.stringify({ id: 'evt_1', type: 'checkout.session.completed', data: { object: {} }, created: 1 });
    const t = Math.floor(Date.now() / 1000);
    const sig = await computeStripeSignature(body, t, SECRET);
    const header = `t=${t},v1=${sig}`;
    const event = await verifyWebhookSignature(body, header, SECRET);
    expect(event.id).toBe('evt_1');
    expect(event.type).toBe('checkout.session.completed');
  });

  it('rejects an invalid signature', async () => {
    const body = JSON.stringify({ id: 'evt_2', type: 'foo', data: { object: {} }, created: 1 });
    const t = Math.floor(Date.now() / 1000);
    const header = `t=${t},v1=00deadbeef`;
    await expect(verifyWebhookSignature(body, header, SECRET)).rejects.toThrow(/Invalid signature/);
  });

  it('rejects missing header', async () => {
    await expect(verifyWebhookSignature('{}', null, SECRET)).rejects.toThrow(/Missing/);
  });

  it('rejects out-of-tolerance timestamp', async () => {
    const body = JSON.stringify({ id: 'evt_3', type: 'foo', data: { object: {} }, created: 1 });
    const t = Math.floor(Date.now() / 1000) - 600; // 10 minutes ago
    const sig = await computeStripeSignature(body, t, SECRET);
    const header = `t=${t},v1=${sig}`;
    await expect(verifyWebhookSignature(body, header, SECRET)).rejects.toThrow(/tolerance/);
  });
});
