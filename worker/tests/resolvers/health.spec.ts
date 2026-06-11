import { describe, it, expect } from 'vitest';
import health from '../../resolvers/health';

describe('Query.health', () => {
  it('returns "ok"', async () => {
    const result = await health();
    expect(result).toBe('ok');
  });
});
