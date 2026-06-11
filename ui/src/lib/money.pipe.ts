import { Pipe, PipeTransform } from '@angular/core';

/**
 * Format a cents value as a currency-prefixed amount.
 *
 *   {{ 79900 | money:'USD' }}  → "$799.00"
 *   {{ 79900 | money:'PHP' }}  → "₱799.00"
 *   {{ 79900 | money }}        → "$799.00" (USD default)
 *
 * Always interpolate money via this pipe (or via <resohaus-price>); never
 * hand-write currency symbols inline.
 */
@Pipe({
  name: 'money',
  standalone: true,
  pure: true,
})
export class MoneyPipe implements PipeTransform {
  transform(cents: number | null | undefined, currency: string = 'USD'): string {
    if (cents == null || Number.isNaN(cents)) return '';
    const value = (cents / 100).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    const symbol = currency === 'USD'
      ? '$'
      : currency === 'PHP'
        ? '₱'
        : `${currency} `;
    return `${symbol}${value}`;
  }
}
