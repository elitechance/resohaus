import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular/standalone';
import { signal } from '@angular/core';
import { CheckoutPage } from './checkout.page';
import { CartService, Cart } from '../../../services/cart.service';
import { PolishService } from '../../../services/polish.service';

const emptyCart: Cart = {
  id: 'c1',
  sessionToken: 's1',
  customerId: null,
  status: 'open',
  currency: 'USD',
  items: [],
  discountCode: null,
  subtotalCents: 0,
  taxCents: 0,
  discountCents: 0,
  shippingCents: 0,
  totalCents: 0,
  reservations: [],
};

const filledCart: Cart = {
  ...emptyCart,
  items: [
    { id: 'i1', variantId: 'v1', productSlug: 's', productName: 'Tee', variantLabel: 'M', qty: 1, unitPriceCents: 50000, lineTotalCents: 50000, isTaxExempt: false, customizationText: null, customizationPhotoAssetId: null, customizationPhotoUrl: null },
  ],
  subtotalCents: 50000,
  taxCents: 6000,
  totalCents: 56000,
};

describe('CheckoutPage', () => {
  let cartSvc: jasmine.SpyObj<CartService>;
  let router: jasmine.SpyObj<Router>;

  function setUp(initialCart: Cart | null) {
    const cart = signal<Cart | null>(initialCart);
    cartSvc = jasmine.createSpyObj<CartService>('CartService', ['refresh', 'createCheckoutSession', 'sessionToken'], { cart });
    cartSvc.refresh.and.resolveTo(initialCart);
    cartSvc.sessionToken.and.returnValue('sess-1');
    const polish = jasmine.createSpyObj<PolishService>('PolishService', ['listApplicableShippingMethods']);
    polish.listApplicableShippingMethods.and.resolveTo([]);

    TestBed.configureTestingModule({
      providers: [
        { provide: CartService, useValue: cartSvc },
        { provide: PolishService, useValue: polish },
        provideRouter([]),
        provideIonicAngular(),
      ],
    });
    router = TestBed.inject(Router) as jasmine.SpyObj<Router>;
    spyOn(router, 'navigateByUrl').and.resolveTo(true);
  }

  it('redirects to /cart when cart is empty on init', async () => {
    setUp(emptyCart);
    const fixture = TestBed.createComponent(CheckoutPage);
    await fixture.componentInstance.ngOnInit();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/cart');
  });

  it('does not redirect when cart has items', async () => {
    setUp(filledCart);
    const fixture = TestBed.createComponent(CheckoutPage);
    await fixture.componentInstance.ngOnInit();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('valid() requires email + line1 + city + postal + country', () => {
    setUp(filledCart);
    const fixture = TestBed.createComponent(CheckoutPage);
    const c = fixture.componentInstance;
    expect(c.valid()).toBeFalse();
    c.form.email = 'a@b.c';
    c.form.line1 = '1 Main';
    c.form.city = 'Manila';
    c.form.postal = '1000';
    c.form.country = 'PH';
    expect(c.valid()).toBeTrue();
  });
});
