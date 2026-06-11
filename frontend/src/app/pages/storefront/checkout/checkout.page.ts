import { Component, inject, signal, OnInit } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import {
  IonButton,
  IonList,
  IonItem,
  IonInput,
  IonText,
  IonNote,
  IonRadio,
  IonRadioGroup,
  IonLabel,
} from '@ionic/angular/standalone';
import { CartService } from '../../../services/cart.service';
import { PolishService, ShippingMethod } from '../../../services/polish.service';
import { MoneyPipe } from '@resohaus/ui';

@Component({
  selector: 'resohaus-checkout-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    IonButton,
    IonList,
    IonItem,
    IonInput,
    IonText,
    IonNote,
    IonRadio,
    IonRadioGroup,
    IonLabel,
    MoneyPipe,
  ],
  template: `
    <div class="page ion-padding">
      <a class="back-link" routerLink="/cart">← Back to cart</a>
      <h1 class="page-title">Checkout</h1>
      @if (!cart() || cart()!.items.length === 0) {
        <ion-text>Your cart is empty.</ion-text>
        <ion-button [routerLink]="['/products']" expand="block">Continue shopping</ion-button>
      } @else {
        <form (ngSubmit)="submit()">
          <ion-list>
            <ion-item>
              <ion-input
                label="Email"
                labelPlacement="stacked"
                type="email"
                name="email"
                [(ngModel)]="form.email"
                required
              ></ion-input>
            </ion-item>
            <ion-item>
              <ion-input label="Address line 1" labelPlacement="stacked" name="line1" [(ngModel)]="form.line1" required></ion-input>
            </ion-item>
            <ion-item>
              <ion-input label="Address line 2" labelPlacement="stacked" name="line2" [(ngModel)]="form.line2"></ion-input>
            </ion-item>
            <ion-item>
              <ion-input label="City" labelPlacement="stacked" name="city" [(ngModel)]="form.city" required></ion-input>
            </ion-item>
            <ion-item>
              <ion-input label="Region" labelPlacement="stacked" name="region" [(ngModel)]="form.region"></ion-input>
            </ion-item>
            <ion-item>
              <ion-input label="Postal code" labelPlacement="stacked" name="postal" [(ngModel)]="form.postal" required></ion-input>
            </ion-item>
            <ion-item>
              <ion-input label="Country" labelPlacement="stacked" name="country" [(ngModel)]="form.country" required></ion-input>
            </ion-item>
          </ion-list>

          @if (shippingMethods().length > 0) {
            <ion-list>
              <ion-radio-group [(ngModel)]="form.shippingMethodId" name="shippingMethodId">
                @for (m of shippingMethods(); track m.id) {
                  <ion-item>
                    <ion-radio [value]="m.id">
                      <ion-label>
                        <h3>{{ m.name }}</h3>
                        <p>{{ m.priceCents | money:'USD' }}</p>
                      </ion-label>
                    </ion-radio>
                  </ion-item>
                }
              </ion-radio-group>
            </ion-list>
          }

          <div class="totals ion-padding-vertical">
            @if (selectedShippingPrice() > 0) {
              <div><span>Shipping</span><span>{{ selectedShippingPrice() | money:'USD' }}</span></div>
            }
            <div><span>Total</span><span><strong>{{ (cart()!.totalCents + selectedShippingPrice()) | money:'USD' }}</strong></span></div>
          </div>

          @if (error()) {
            <ion-note color="danger">{{ error() }}</ion-note>
          }

          <ion-button expand="block" type="submit" [disabled]="busy() || !valid()">
            {{ busy() ? 'Redirecting…' : 'Pay with Stripe' }}
          </ion-button>
        </form>
      }
    </div>
  `,
  styles: [`
    .back-link { display: inline-block; padding: 8px 0; color: var(--lokal-ink-muted, #9a9a98); text-decoration: none; font-size: 0.85rem; }
    .back-link:hover { color: var(--lokal-ink, #6c6c6a); }
    .page-title { margin: 12px 0 24px; font-size: 1.5rem; font-weight: 500; letter-spacing: 0.04em; }
    ion-list {
      border: 1px solid var(--lokal-border, #d9d8d2);
      border-radius: var(--lokal-radius, 4px);
      margin: 16px 0;
    }
    .totals {
      font-variant-numeric: tabular-nums;
      padding: 16px 0;
      border-top: 1px solid var(--lokal-border, #d9d8d2);
      margin-top: 16px;
    }
    .totals div {
      display: flex;
      justify-content: space-between;
      padding: 4px 0;
      color: var(--lokal-ink, #6c6c6a);
    }
  `],
})
export class CheckoutPage implements OnInit {
  private cartSvc = inject(CartService);
  private router = inject(Router);
  private polish = inject(PolishService);

  cart = this.cartSvc.cart;
  busy = signal(false);
  error = signal<string | null>(null);
  shippingMethods = signal<ShippingMethod[]>([]);

  form = {
    email: '',
    line1: '',
    line2: '',
    city: '',
    region: '',
    postal: '',
    country: 'PH',
    shippingMethodId: '',
  };

  selectedShippingPrice(): number {
    const m = this.shippingMethods().find((x) => x.id === this.form.shippingMethodId);
    return m?.priceCents ?? 0;
  }

  async ngOnInit() {
    const c = await this.cartSvc.refresh();
    if (!c || c.items.length === 0) {
      this.router.navigateByUrl('/cart');
      return;
    }
    try {
      const token = this.cartSvc.sessionToken();
      if (token) {
        const methods = await this.polish.listApplicableShippingMethods(token);
        this.shippingMethods.set(methods);
        if (methods.length > 0) this.form.shippingMethodId = methods[0].id;
      }
    } catch { /* shipping methods optional */ }
  }

  valid(): boolean {
    return !!(this.form.email && this.form.line1 && this.form.city && this.form.postal && this.form.country);
  }

  async submit() {
    this.busy.set(true);
    this.error.set(null);
    try {
      const session = await this.cartSvc.createCheckoutSession({
        customerEmail: this.form.email,
        shippingAddress: {
          line1: this.form.line1,
          line2: this.form.line2 || null,
          city: this.form.city,
          region: this.form.region || null,
          postal: this.form.postal,
          country: this.form.country,
        },
      });
      window.location.href = session.url;
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'Checkout failed');
      this.busy.set(false);
    }
  }
}
