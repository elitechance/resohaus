import { describe, it, expect } from 'vitest';
import { renderOrderConfirmation } from '../../templates/order-confirmation';

const baseData = {
  shopName: 'Resohaus',
  orderNumber: 'RH-000001',
  customerEmail: 'cust@example.com',
  items: [
    { name: 'Test Tee', variantLabel: 'Small', qty: 2, unitPriceCents: 50000, lineTotalCents: 100000 },
  ],
  subtotalCents: 100000,
  taxCents: 12000,
  shippingCents: 0,
  discountCents: 0,
  totalCents: 112000,
  currency: 'USD',
  supportEmail: 'support@resohaus.co',
};

describe('renderOrderConfirmation', () => {
  it('includes order number, items, and total', () => {
    const html = renderOrderConfirmation(baseData);
    expect(html).toContain('RH-000001');
    expect(html).toContain('Test Tee');
    expect(html).toContain('Small');
    expect(html).toContain('$1,000.00'); // line total
    expect(html).toContain('$1,120.00'); // grand total
    expect(html).toContain('$120.00'); // tax
  });

  it('omits Tax row when 0', () => {
    const html = renderOrderConfirmation({ ...baseData, taxCents: 0 });
    expect(html).not.toContain('>Tax<');
  });

  it('shows discount line when present', () => {
    const html = renderOrderConfirmation({ ...baseData, discountCents: 10000 });
    expect(html).toContain('Discount');
    expect(html).toContain('-$100.00');
  });

  it('renders shipping address when provided', () => {
    const html = renderOrderConfirmation({
      ...baseData,
      shippingAddress: {
        line1: '1 Main St',
        line2: 'Apt 2',
        city: 'Manila',
        region: 'Metro Manila',
        postal: '1000',
        country: 'PH',
      },
    });
    expect(html).toContain('1 Main St');
    expect(html).toContain('Apt 2');
    expect(html).toContain('Manila');
    expect(html).toContain('Metro Manila');
  });

  it('escapes HTML in user data', () => {
    const html = renderOrderConfirmation({
      ...baseData,
      items: [{ name: '<script>alert(1)</script>', variantLabel: 'X', qty: 1, unitPriceCents: 100, lineTotalCents: 100 }],
    });
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });
});
