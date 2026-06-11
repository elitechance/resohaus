import { Component, inject, signal, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import {
  IonContent, IonHeader, IonTitle, IonToolbar, IonList, IonItem, IonLabel,
  IonBadge, IonText, IonChip, IonSearchbar, IonButtons, IonBackButton,
} from '@ionic/angular/standalone';
import { OrdersService, Order } from '../../../services/orders.service';
import { MoneyPipe } from '@resohaus/ui';
import { PageHeaderComponent } from '../../../shell/page-header.component';

const STATUSES = ['pending', 'paid', 'fulfilling', 'shipped', 'delivered', 'cancelled', 'refunded'] as const;

@Component({
  selector: 'resohaus-admin-orders-list-page',
  standalone: true,
  imports: [
    FormsModule,
    PageHeaderComponent,
    IonContent, IonHeader, IonTitle, IonToolbar, IonList, IonItem, IonLabel,
    IonBadge, IonText, IonChip, IonSearchbar, IonButtons, IonBackButton,
    MoneyPipe,
  ],
  template: `
    <resohaus-page-header>
      <ion-back-button toolbar-start defaultHref="/admin" />
    </resohaus-page-header>
    <ion-content class="ion-padding">
      <h1 class="page-title">Admin · Orders</h1>
      <ion-searchbar [(ngModel)]="searchQuery" (ionInput)="onSearch()" debounce="300" placeholder="Search by number or email"></ion-searchbar>

      <div class="chips">
        <ion-chip [color]="!statusFilter() ? 'primary' : 'medium'" (click)="filter(null)">
          <ion-label>All</ion-label>
        </ion-chip>
        @for (s of statuses; track s) {
          <ion-chip [color]="statusFilter() === s ? 'primary' : 'medium'" (click)="filter(s)">
            <ion-label>{{ s }}</ion-label>
          </ion-chip>
        }
      </div>

      @if (loading()) {
        <ion-text>Loading…</ion-text>
      } @else if (orders().length === 0) {
        <ion-text>No orders.</ion-text>
      } @else {
        <ion-list>
          @for (o of orders(); track o.id) {
            <ion-item button (click)="open(o.id)">
              <ion-label>
                <h2>{{ o.number }}</h2>
                <p>{{ o.customerEmail }} · {{ o.totalCents | money:'USD' }}</p>
              </ion-label>
              <ion-badge slot="end" [color]="badgeColor(o.status)">{{ o.status }}</ion-badge>
            </ion-item>
          }
        </ion-list>
      }
    </ion-content>
  `,
  styles: [`.chips { display: flex; gap: 4px; flex-wrap: wrap; padding: 8px 0; }`],
})
export class AdminOrdersListPage implements OnInit {
  private orders$ = inject(OrdersService);
  private router = inject(Router);

  orders = signal<Order[]>([]);
  loading = signal(true);
  statusFilter = signal<string | null>(null);
  searchQuery = '';
  statuses = STATUSES;

  async ngOnInit() { await this.refresh(); }

  async refresh() {
    this.loading.set(true);
    try {
      this.orders.set(await this.orders$.adminListOrders({
        status: this.statusFilter() ? [this.statusFilter()!] : undefined,
        q: this.searchQuery || undefined,
      }));
    } finally {
      this.loading.set(false);
    }
  }

  async filter(s: string | null) { this.statusFilter.set(s); await this.refresh(); }
  async onSearch() { await this.refresh(); }
  open(id: string) { this.router.navigateByUrl(`/admin/orders/${id}`); }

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
