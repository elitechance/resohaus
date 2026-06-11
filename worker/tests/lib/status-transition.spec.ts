import { describe, it, expect } from 'vitest';
import { canTransition, validateTransition, InvalidStatusTransition } from '../../lib/orders/status-transition';

describe('order status machine', () => {
  it('allows pending → paid', () => {
    expect(canTransition('pending', 'paid')).toBe(true);
  });
  it('allows paid → fulfilling', () => {
    expect(canTransition('paid', 'fulfilling')).toBe(true);
  });
  it('allows fulfilling → shipped', () => {
    expect(canTransition('fulfilling', 'shipped')).toBe(true);
  });
  it('allows shipped → delivered', () => {
    expect(canTransition('shipped', 'delivered')).toBe(true);
  });
  it('allows paid → refunded', () => {
    expect(canTransition('paid', 'refunded')).toBe(true);
  });
  it('rejects shipped → pending', () => {
    expect(canTransition('shipped', 'pending')).toBe(false);
  });
  it('rejects delivered → anything', () => {
    expect(canTransition('delivered', 'cancelled')).toBe(false);
    expect(canTransition('delivered', 'refunded')).toBe(false);
  });
  it('validateTransition throws for invalid moves', () => {
    expect(() => validateTransition('shipped', 'pending')).toThrow(InvalidStatusTransition);
  });
});
