import { TestBed, ComponentFixture } from '@angular/core/testing';
import { Component } from '@angular/core';
import { provideIonicAngular } from '@ionic/angular/standalone';
import { ProductCardComponent, ProductCardData } from '@resohaus/ui';

@Component({
  standalone: true,
  imports: [ProductCardComponent],
  template: `<resohaus-product-card [product]="data" (open)="opened.emit($event)" />`,
})
class HostComponent {
  data!: ProductCardData;
  opened = { emit: jasmine.createSpy('emit') } as unknown as { emit: jasmine.Spy };
}

const baseData: ProductCardData = {
  id: 'p1',
  slug: 'test-tee',
  name: 'Test Tee',
  tagline: 'Soft',
  status: 'active',
  basePriceCents: 50000,
  currency: 'USD',
  images: [{ url: 'https://x/y.png', altText: 'tee' }],
};

describe('ProductCardComponent', () => {
  let fixture: ComponentFixture<HostComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [provideIonicAngular()],
    }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.data = baseData;
    fixture.detectChanges();
  });

  it('renders name + tagline + price', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Test Tee');
    expect(el.textContent).toContain('Soft');
    expect(el.textContent).toContain('$500.00');
  });

  it('shows status badge for non-active', () => {
    fixture.componentInstance.data = { ...baseData, status: 'archived' };
    fixture.detectChanges();
    const badge = fixture.nativeElement.querySelector('ion-badge');
    expect(badge).toBeTruthy();
    expect(badge.textContent).toContain('archived');
  });

  it('hides status badge for active', () => {
    fixture.componentInstance.data = { ...baseData, status: 'active' };
    fixture.detectChanges();
    const badge = fixture.nativeElement.querySelector('ion-badge');
    expect(badge).toBeNull();
  });

  it('emits slug on click', () => {
    const card = fixture.nativeElement.querySelector('ion-card') as HTMLElement;
    card.click();
    expect(fixture.componentInstance.opened.emit).toHaveBeenCalledWith('test-tee');
  });
});
