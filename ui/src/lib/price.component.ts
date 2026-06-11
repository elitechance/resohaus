import { Component, computed, input } from '@angular/core';

@Component({
  selector: 'resohaus-price',
  standalone: true,
  template: `<span class="price">{{ display() }}</span>`,
  styles: [`.price { font-weight: 600; }`],
})
export class PriceComponent {
  cents = input.required<number>();
  currency = input<string>('PHP');

  display = computed(() => {
    const c = this.cents();
    const cur = this.currency();
    const value = (c / 100).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const symbol = cur === 'PHP' ? '₱' : cur === 'USD' ? '$' : `${cur} `;
    return `${symbol}${value}`;
  });
}
