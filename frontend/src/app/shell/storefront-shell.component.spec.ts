import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular/standalone';
import { signal, computed } from '@angular/core';
import { StorefrontShellComponent } from './storefront-shell.component';
import { CartService, Cart } from '../services/cart.service';
import { PolishService } from '../services/polish.service';

const filledCart: Cart = {
  id: 'c1',
  sessionToken: 's1',
  customerId: null,
  status: 'open',
  currency: 'USD',
  items: [
    { id: 'i1', variantId: 'v1', productSlug: 's', productName: 'Tee', variantLabel: 'M', qty: 3, unitPriceCents: 50000, lineTotalCents: 150000, isTaxExempt: false, customizationText: null, customizationPhotoAssetId: null, customizationPhotoUrl: null },
    { id: 'i2', variantId: 'v2', productSlug: 's2', productName: 'Mug', variantLabel: 'White', qty: 2, unitPriceCents: 49900, lineTotalCents: 99800, isTaxExempt: false, customizationText: null, customizationPhotoAssetId: null, customizationPhotoUrl: null },
  ],
  discountCode: null,
  subtotalCents: 0, taxCents: 0, discountCents: 0, shippingCents: 0, totalCents: 0,
  reservations: [],
};

describe('StorefrontShellComponent', () => {
  let cartSvc: jasmine.SpyObj<CartService>;
  let polish: jasmine.SpyObj<PolishService>;

  function setUp(initialCart: Cart | null) {
    const cart = signal<Cart | null>(initialCart);
    const lineCount = computed(() => cart()?.items.reduce((s, i) => s + i.qty, 0) ?? 0);
    cartSvc = jasmine.createSpyObj<CartService>('CartService', ['refresh'], { cart, lineCount });
    cartSvc.refresh.and.resolveTo(initialCart);
    polish = jasmine.createSpyObj<PolishService>('PolishService', ['getSettings']);
    polish.getSettings.and.rejectWith(new Error('settings unavailable in test'));

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideIonicAngular(),
        { provide: CartService, useValue: cartSvc },
        { provide: PolishService, useValue: polish },
      ],
    });
  }

  it('hides badge when cart is empty (lineCount 0)', async () => {
    setUp(null);
    const fixture = TestBed.createComponent(StorefrontShellComponent);
    await fixture.componentInstance.ngOnInit();
    fixture.detectChanges();
    const badge = fixture.nativeElement.querySelector('.cart-link ion-badge');
    expect(badge).toBeNull();
  });

  it('shows the summed line count when cart has items', async () => {
    setUp(filledCart);
    const fixture = TestBed.createComponent(StorefrontShellComponent);
    await fixture.componentInstance.ngOnInit();
    fixture.detectChanges();
    expect(fixture.componentInstance.lineCount()).toBe(5);
    const badge = fixture.nativeElement.querySelector('.cart-link ion-badge');
    expect(badge?.textContent.trim()).toBe('5');
  });

  it('refreshes cart on init', async () => {
    setUp(null);
    const fixture = TestBed.createComponent(StorefrontShellComponent);
    await fixture.componentInstance.ngOnInit();
    expect(cartSvc.refresh).toHaveBeenCalledTimes(1);
  });

  it('does not render any nav links (categories nav was removed)', async () => {
    setUp(null);
    const fixture = TestBed.createComponent(StorefrontShellComponent);
    await fixture.componentInstance.ngOnInit();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('nav')).toBeNull();
  });

  it('cart button targets /cart', async () => {
    setUp(null);
    const fixture = TestBed.createComponent(StorefrontShellComponent);
    await fixture.componentInstance.ngOnInit();
    fixture.detectChanges();
    const cartButton = fixture.nativeElement.querySelector('.cart-link');
    expect(cartButton?.getAttribute('ng-reflect-router-link')).toBe('/cart');
  });

  it('renders the wordmark when no logoUrl is set', async () => {
    setUp(null);
    const fixture = TestBed.createComponent(StorefrontShellComponent);
    await fixture.componentInstance.ngOnInit();
    fixture.detectChanges();
    const logo = fixture.nativeElement.querySelector('.logo');
    const img = fixture.nativeElement.querySelector('.logo-img');
    expect(logo?.textContent?.trim()).toBe('RESOHAUS');
    expect(img).toBeNull();
  });
});
