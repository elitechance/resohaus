import { Component, inject, signal, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import {
  IonContent, IonHeader, IonTitle, IonToolbar, IonButtons, IonBackButton,
  IonList, IonItem, IonLabel, IonBadge, IonText,
} from '@ionic/angular/standalone';
import { OrdersService, Order } from '../../../services/orders.service';
import { MoneyPipe } from '@resohaus/ui';
import { PageHeaderComponent } from '../../../shell/page-header.component';

@Component({
  selector: 'resohaus-account-orders-page',
  standalone: true,
  imports: [
    PageHeaderComponent,
    IonContent, IonHeader, IonTitle, IonToolbar, IonButtons, IonBackButton,
    IonList, IonItem, IonLabel, IonBadge, IonText, MoneyPipe,
  ],
  template: `
    <resohaus-page-header>
      <ion-back-button toolbar-start defaultHref="/account" />
    </resohaus-page-header>
    <ion-content class="ion-padding">
      <h1 class="page-title">My orders</h1>
      @if (loading()) {
        <ion-text>Loading…</ion-text>
      } @else if (orders().length === 0) {
        <ion-text><h3>No orders yet</h3><p>Your purchases will show up here.</p></ion-text>
      } @else {
        <ion-list>
          @for (o of orders(); track o.id) {
            <ion-item button (click)="open(o.id)">
              <ion-label>
                <h2>{{ o.number }}</h2>
                <p>{{ o.createdAt }} · {{ o.totalCents | money:'USD' }}</p>
              </ion-label>
              <ion-badge slot="end" [color]="badgeColor(o.status)">{{ o.status }}</ion-badge>
            </ion-item>
          }
        </ion-list>
      }
    </ion-content>
  `,
})
export class AccountOrdersPage implements OnInit {
  private orders$ = inject(OrdersService);
  private router = inject(Router);

  orders = signal<Order[]>([]);
  loading = signal(true);

  async ngOnInit() {
    try {
      this.orders.set(await this.orders$.listMyOrders());
    } finally {
      this.loading.set(false);
    }
  }

  badgeColor(status: string): string {
    switch (status) {
      case 'paid': return 'success';
      case 'shipped': return 'tertiary';
      case 'delivered': return 'success';
      case 'refunded': return 'medium';
      case 'cancelled': return 'danger';
      default: return 'warning';
    }
  }

  open(id: string) {
    this.router.navigateByUrl(`/account/orders/${id}`);
  }
}
