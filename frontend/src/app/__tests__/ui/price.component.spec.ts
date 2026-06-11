import { TestBed, ComponentFixture } from '@angular/core/testing';
import { Component } from '@angular/core';
import { PriceComponent } from '@resohaus/ui';

@Component({
  standalone: true,
  imports: [PriceComponent],
  template: `<resohaus-price [cents]="cents" [currency]="currency" />`,
})
class HostComponent {
  cents = 0;
  currency = 'PHP';
}

describe('PriceComponent', () => {
  let fixture: ComponentFixture<HostComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
  });

  it('formats PHP cents as ₱X.XX', () => {
    fixture.componentInstance.cents = 12345;
    fixture.componentInstance.currency = 'PHP';
    fixture.detectChanges();
    const el = fixture.nativeElement.querySelector('.price') as HTMLElement;
    expect(el.textContent?.trim()).toBe('₱123.45');
  });

  it('formats USD with $', () => {
    fixture.componentInstance.cents = 100000;
    fixture.componentInstance.currency = 'USD';
    fixture.detectChanges();
    expect((fixture.nativeElement.querySelector('.price') as HTMLElement).textContent).toContain('$');
    expect((fixture.nativeElement.querySelector('.price') as HTMLElement).textContent).toContain('1,000.00');
  });

  it('handles zero', () => {
    fixture.componentInstance.cents = 0;
    fixture.componentInstance.currency = 'PHP';
    fixture.detectChanges();
    expect((fixture.nativeElement.querySelector('.price') as HTMLElement).textContent?.trim()).toBe('₱0.00');
  });
});
