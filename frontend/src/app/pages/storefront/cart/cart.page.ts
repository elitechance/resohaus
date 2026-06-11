import { Component, inject, signal, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  IonButton,
  IonList,
  IonItem,
  IonLabel,
  IonInput,
  IonText,
  IonNote,
  IonCard,
  IonCardContent,
  ToastController,
} from '@ionic/angular/standalone';
import { CartService } from '../../../services/cart.service';
import { MoneyPipe } from '@resohaus/ui';

@Component({
  selector: 'resohaus-cart-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    IonButton,
    IonList,
    IonItem,
    IonLabel,
    IonInput,
    IonText,
    IonNote,
    IonCard,
    IonCardContent,
    MoneyPipe,
  ],
  template: `
    <div class="page ion-padding">
      <a class="back-link" routerLink="/products">← Continue shopping</a>
      <h1 class="page-title">Cart</h1>
      @if (loading()) {
        <ion-text>Loading…</ion-text>
      } @else if (!cart() || cart()!.items.length === 0) {
        <ion-text>
          <h2>Your cart is empty</h2>
          <p>Browse the catalog and add items.</p>
        </ion-text>
        <ion-button [routerLink]="['/products']" expand="block">Continue shopping</ion-button>
      } @else {
        <ion-list>
          @for (item of cart()!.items; track item.id) {
            <ion-item>
              <ion-label>
                <h2>{{ item.productName }}</h2>
                <p>{{ item.variantLabel }} · {{ item.unitPriceCents | money:'USD' }}</p>
                @if (item.customizationText) {
                  <p class="customization">"{{ item.customizationText }}"</p>
                }
                @if (item.customizationPhotoUrl) {
                  <img class="cust-thumb" [src]="item.customizationPhotoUrl" alt="customization preview" />
                }
              </ion-label>
              <ion-input
                slot="end"
                type="number"
                style="max-width: 70px"
                [value]="item.qty"
                min="0"
                (ionChange)="updateQty(item.id, $event.detail.value)"
              ></ion-input>
              <ion-button slot="end" fill="clear" color="danger" (click)="remove(item.id)">
                Remove
              </ion-button>
            </ion-item>
          }
        </ion-list>

        <ion-card>
          <ion-card-content>
            <ion-list>
              <ion-item>
                <ion-input
                  label="Discount code"
                  labelPlacement="stacked"
                  placeholder="WELCOME10"
                  [(ngModel)]="discountInput"
                ></ion-input>
                <ion-button slot="end" (click)="applyCode()" [disabled]="!discountInput">Apply</ion-button>
              </ion-item>
              @if (cart()!.discountCode) {
                <ion-item>
                  <ion-label>
                    <h3>Code: {{ cart()!.discountCode!.code }}</h3>
                    <p>{{ cart()!.discountCode!.type === 'percent' ? cart()!.discountCode!.value + '% off' : (cart()!.discountCode!.value | money:'USD') + ' off' }}</p>
                  </ion-label>
                </ion-item>
              }
            </ion-list>

            <div class="totals">
              <div><span>Subtotal</span><span>{{ cart()!.subtotalCents | money:'USD' }}</span></div>
              @if (cart()!.discountCents > 0) {
                <div><span>Discount</span><span>-{{ cart()!.discountCents | money:'USD' }}</span></div>
              }
              <div><span>Tax</span><span>{{ cart()!.taxCents | money:'USD' }}</span></div>
              @if (cart()!.shippingCents > 0) {
                <div><span>Shipping</span><span>{{ cart()!.shippingCents | money:'USD' }}</span></div>
              }
              <div class="grand"><span>Total</span><span>{{ cart()!.totalCents | money:'USD' }}</span></div>
            </div>

            <ion-button expand="block" [routerLink]="['/checkout']" class="ion-margin-top">
              Checkout
            </ion-button>

            @if (cart()!.reservations.length > 0) {
              <ion-note color="medium" class="ion-margin-top">
                <small>Items reserved until {{ earliestExpiry() }}</small>
              </ion-note>
            }
          </ion-card-content>
        </ion-card>
      }
    </div>
  `,
  styles: [`
    .back-link { display: inline-block; padding: 8px 0; color: var(--lokal-ink-muted, #9a9a98); text-decoration: none; font-size: 0.85rem; }
    .back-link:hover { color: var(--lokal-ink, #6c6c6a); }
    .page-title { margin: 12px 0 24px; font-size: 1.5rem; font-weight: 500; letter-spacing: 0.04em; }
    ion-card {
      box-shadow: none;
      border: 1px solid var(--lokal-border, #d9d8d2);
      border-radius: var(--lokal-radius, 4px);
      margin: 16px 0;
    }
    .totals {
      padding: 12px 0;
      font-variant-numeric: tabular-nums;
    }
    .totals div {
      display: flex;
      justify-content: space-between;
      padding: 4px 0;
      color: var(--lokal-ink, #6c6c6a);
    }
    .totals .grand {
      font-weight: 600;
      font-size: 1.05rem;
      border-top: 1px solid var(--lokal-border, #d9d8d2);
      margin-top: 8px;
      padding-top: 12px;
    }
    .customization {
      font-style: italic;
      color: var(--lokal-ink-muted, #9a9a98);
      margin-top: 4px;
    }
    .cust-thumb {
      display: block;
      margin-top: 6px;
      max-width: 80px;
      max-height: 80px;
      object-fit: cover;
      border: 1px solid var(--lokal-border, #d9d8d2);
    }
  `],
})
export class CartPage implements OnInit {
  private cartSvc = inject(CartService);
  private router = inject(Router);
  private toast = inject(ToastController);

  cart = this.cartSvc.cart;
  loading = signal(true);
  discountInput = '';

  async ngOnInit() {
    try {
      await this.cartSvc.refresh();
    } finally {
      this.loading.set(false);
    }
  }

  earliestExpiry(): string {
    const r = this.cart()?.reservations ?? [];
    if (r.length === 0) return '';
    const earliest = r.map((x) => new Date(x.expiresAt).getTime()).sort()[0];
    return new Date(earliest).toLocaleTimeString();
  }

  async updateQty(itemId: string, value: number | string | null | undefined) {
    const qty = Number(value) || 0;
    try {
      await this.cartSvc.updateCartItem(itemId, qty);
    } catch (err) {
      const t = await this.toast.create({
        message: err instanceof Error ? err.message : 'Update failed',
        duration: 2500,
        color: 'danger',
      });
      await t.present();
    }
  }

  async remove(itemId: string) {
    await this.cartSvc.removeCartItem(itemId);
  }

  async applyCode() {
    try {
      await this.cartSvc.addCartDiscount(this.discountInput);
      this.discountInput = '';
    } catch (err) {
      const t = await this.toast.create({
        message: err instanceof Error ? err.message : 'Invalid code',
        duration: 2500,
        color: 'danger',
      });
      await t.present();
    }
  }
}
