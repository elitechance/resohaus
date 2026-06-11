import { Component, inject, signal, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import {
  IonContent, IonHeader, IonTitle, IonToolbar, IonButtons, IonBackButton,
  IonText, IonBadge, IonList, IonItem, IonLabel, IonCard, IonCardHeader,
  IonCardTitle, IonCardContent,
} from '@ionic/angular/standalone';
import { OrdersService, Order } from '../../../services/orders.service';
import { MoneyPipe } from '@resohaus/ui';
import { PageHeaderComponent } from '../../../shell/page-header.component';

@Component({
  selector: 'resohaus-account-order-detail-page',
  standalone: true,
  imports: [
    PageHeaderComponent,
    IonContent, IonHeader, IonTitle, IonToolbar, IonButtons, IonBackButton,
    IonText, IonBadge, IonList, IonItem, IonLabel, IonCard, IonCardHeader,
    IonCardTitle, IonCardContent, MoneyPipe,
  ],
  template: `
    <resohaus-page-header>
      <ion-back-button toolbar-start defaultHref="/account/orders" />
    </resohaus-page-header>
    <ion-content class="ion-padding">
      <h1 class="page-title">{{ order()?.number || 'Order' }}</h1>
      @if (loading()) {
        <ion-text>Loading…</ion-text>
      } @else if (!order()) {
        <ion-text><h3>Order not found</h3></ion-text>
      } @else {
        <ion-card>
          <ion-card-header>
            <ion-card-title>{{ order()!.number }}</ion-card-title>
          </ion-card-header>
          <ion-card-content>
            <ion-badge [color]="badgeColor(order()!.status)">{{ order()!.status }}</ion-badge>
            <p>Total: {{ order()!.totalCents | money:'USD' }}</p>
            @if (order()!.refundedAmountCents > 0) {
              <p>Refunded: {{ order()!.refundedAmountCents | money:'USD' }}</p>
            }
          </ion-card-content>
        </ion-card>

        <ion-card>
          <ion-card-header><ion-card-title>Items</ion-card-title></ion-card-header>
          <ion-card-content>
            <ion-list>
              @for (it of order()!.items; track it.id) {
                <ion-item>
                  <ion-label>
                    <h3>{{ it.productName }}</h3>
                    <p>{{ it.variantLabel }} × {{ it.qty }} · {{ it.lineTotalCents | money:'USD' }}</p>
                  </ion-label>
                </ion-item>
              }
            </ion-list>
          </ion-card-content>
        </ion-card>

        @if (order()!.shippingAddress) {
          <ion-card>
            <ion-card-header><ion-card-title>Shipping address</ion-card-title></ion-card-header>
            <ion-card-content>
              <p>
                {{ order()!.shippingAddress!.line1 }}<br />
                @if (order()!.shippingAddress!.line2) { {{ order()!.shippingAddress!.line2 }}<br /> }
                {{ order()!.shippingAddress!.city }}{{ order()!.shippingAddress!.region ? ', ' + order()!.shippingAddress!.region : '' }} {{ order()!.shippingAddress!.postal }}<br />
                {{ order()!.shippingAddress!.country }}
              </p>
            </ion-card-content>
          </ion-card>
        }

        <ion-card>
          <ion-card-header><ion-card-title>Timeline</ion-card-title></ion-card-header>
          <ion-card-content>
            <ion-list>
              @for (e of order()!.events; track e.id) {
                <ion-item>
                  <ion-label>
                    <h3>{{ e.type }}</h3>
                    <p>{{ e.createdAt }}</p>
                  </ion-label>
                </ion-item>
              }
            </ion-list>
          </ion-card-content>
        </ion-card>
      }
    </ion-content>
  `,
})
export class AccountOrderDetailPage implements OnInit {
  private orders$ = inject(OrdersService);
  private route = inject(ActivatedRoute);

  order = signal<Order | null>(null);
  loading = signal(true);

  async ngOnInit() {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) { this.loading.set(false); return; }
    try {
      this.order.set(await this.orders$.getMyOrder(id));
    } finally {
      this.loading.set(false);
    }
  }

  badgeColor(status: string): string {
    switch (status) {
      case 'paid':
      case 'delivered': return 'success';
      case 'shipped': return 'tertiary';
      case 'refunded': return 'medium';
      case 'cancelled': return 'danger';
      default: return 'warning';
    }
  }
}
