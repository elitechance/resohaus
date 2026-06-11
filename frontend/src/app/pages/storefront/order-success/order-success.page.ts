import { Component, inject, signal, OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  IonText,
  IonButton,
  IonSpinner,
  IonCard,
  IonCardHeader,
  IonCardTitle,
  IonCardContent,
} from '@ionic/angular/standalone';

@Component({
  selector: 'resohaus-order-success-page',
  standalone: true,
  imports: [
    RouterLink,
    IonText,
    IonButton,
    IonSpinner,
    IonCard,
    IonCardHeader,
    IonCardTitle,
    IonCardContent,
  ],
  template: `
    <div class="page ion-padding">
      @if (loading()) {
        <ion-card>
          <ion-card-header>
            <ion-card-title>Processing your order…</ion-card-title>
          </ion-card-header>
          <ion-card-content>
            <ion-spinner></ion-spinner>
            <p><ion-text color="medium"><small>Stripe is confirming your payment. This usually takes a few seconds.</small></ion-text></p>
          </ion-card-content>
        </ion-card>
      } @else {
        <ion-card>
          <ion-card-header>
            <ion-card-title>Thanks for your order!</ion-card-title>
          </ion-card-header>
          <ion-card-content>
            @if (orderNumber()) {
              <p>Your order <strong>{{ orderNumber() }}</strong> is confirmed. We've sent a receipt to your email.</p>
            } @else {
              <p>Your payment was received. Check your email for a confirmation.</p>
            }
            <ion-button [routerLink]="['/products']" expand="block">Continue shopping</ion-button>
          </ion-card-content>
        </ion-card>
      }
    </div>
  `,
})
export class OrderSuccessPage implements OnInit {
  private route = inject(ActivatedRoute);

  loading = signal(true);
  orderNumber = signal<string | null>(null);

  async ngOnInit() {
    // The :token in the URL is the Stripe checkout session id (cs_...).
    // Phase 3 will add a getOrderByStripeSessionId resolver to fetch it.
    // For phase 2, we just show success after a brief delay.
    setTimeout(() => this.loading.set(false), 2000);
  }
}
