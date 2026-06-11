import { Component, inject, signal, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import {
  IonContent, IonHeader, IonTitle, IonToolbar, IonButtons, IonBackButton,
  IonButton, IonText, IonBadge, IonList, IonItem, IonLabel, IonInput,
  IonCard, IonCardHeader, IonCardTitle, IonCardContent,
  IonModal,
  ToastController,
} from '@ionic/angular/standalone';
import { OrdersService, Order } from '../../../services/orders.service';
import { MoneyPipe } from '@resohaus/ui';
import { PageHeaderComponent } from '../../../shell/page-header.component';

const NEXT: Record<string, string[]> = {
  pending: ['paid', 'cancelled'],
  paid: ['fulfilling', 'cancelled'],
  fulfilling: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
  refunded: [],
};

@Component({
  selector: 'resohaus-admin-order-detail-page',
  standalone: true,
  imports: [
    FormsModule,
    PageHeaderComponent,
    IonContent, IonHeader, IonTitle, IonToolbar, IonButtons, IonBackButton,
    IonButton, IonText, IonBadge, IonList, IonItem, IonLabel, IonInput,
    IonCard, IonCardHeader, IonCardTitle, IonCardContent,
    IonModal,
    MoneyPipe,
  ],
  template: `
    <resohaus-page-header>
      <ion-back-button toolbar-start defaultHref="/admin/orders" />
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
            <p>Customer: {{ order()!.customerEmail }}</p>
            <p>Total: {{ order()!.totalCents | money:'USD' }}</p>
            @if (order()!.refundedAmountCents > 0) {
              <p>Refunded: {{ order()!.refundedAmountCents | money:'USD' }}</p>
            }
          </ion-card-content>
        </ion-card>

        @if (nextActions().length > 0) {
          <ion-card>
            <ion-card-header><ion-card-title>Status</ion-card-title></ion-card-header>
            <ion-card-content>
              @for (s of nextActions(); track s) {
                @if (s === 'shipped') {
                  <ion-button expand="block" (click)="openShipModal()">Mark shipped</ion-button>
                } @else {
                  <ion-button expand="block" [color]="s === 'cancelled' ? 'danger' : 'primary'" (click)="setStatus(s)">
                    Mark {{ s }}
                  </ion-button>
                }
              }
            </ion-card-content>
          </ion-card>
        }

        @if (canRefund()) {
          <ion-card>
            <ion-card-header><ion-card-title>Refund</ion-card-title></ion-card-header>
            <ion-card-content>
              <ion-button expand="block" color="medium" (click)="openRefundModal()">Issue refund</ion-button>
            </ion-card-content>
          </ion-card>
        }

        <ion-card>
          <ion-card-header><ion-card-title>Items</ion-card-title></ion-card-header>
          <ion-card-content>
            <ion-list>
              @for (it of order()!.items; track it.id) {
                <ion-item>
                  <ion-label>
                    <h3>{{ it.productName }}</h3>
                    <p>{{ it.variantLabel }} × {{ it.qty }} · {{ it.lineTotalCents | money:'USD' }}</p>
                    @if (it.customizationText) {
                      <p class="customization-text">Personalisation: "{{ it.customizationText }}"</p>
                    }
                    @if (it.customizationPhotoUrl) {
                      <a [href]="it.customizationPhotoUrl" target="_blank">
                        <img class="customization-thumb" [src]="it.customizationPhotoUrl" alt="customization photo" />
                      </a>
                    }
                  </ion-label>
                </ion-item>
              }
            </ion-list>
          </ion-card-content>
        </ion-card>

        <ion-card>
          <ion-card-header><ion-card-title>Timeline</ion-card-title></ion-card-header>
          <ion-card-content>
            <ion-list>
              @for (e of order()!.events; track e.id) {
                <ion-item>
                  <ion-label>
                    <h3>{{ e.type }}</h3>
                    <p>{{ e.createdAt }}{{ e.payload ? ' · ' + e.payload : '' }}</p>
                  </ion-label>
                </ion-item>
              }
            </ion-list>
          </ion-card-content>
        </ion-card>
      }

      <!-- Ship modal -->
      <ion-modal [isOpen]="showShipModal()" (didDismiss)="showShipModal.set(false)">
        <ng-template>
          <ion-header>
            <ion-toolbar>
              <ion-title>Mark shipped</ion-title>
              <ion-buttons slot="end">
                <ion-button (click)="showShipModal.set(false)">Cancel</ion-button>
              </ion-buttons>
            </ion-toolbar>
          </ion-header>
          <ion-content class="ion-padding">
            <ion-list>
              <ion-item><ion-input label="Tracking number" labelPlacement="stacked" [(ngModel)]="ship.number" /></ion-item>
              <ion-item><ion-input label="Carrier" labelPlacement="stacked" [(ngModel)]="ship.carrier" /></ion-item>
            </ion-list>
            <ion-button expand="block" (click)="confirmShip()">Mark shipped + send email</ion-button>
          </ion-content>
        </ng-template>
      </ion-modal>

      <!-- Refund modal -->
      <ion-modal [isOpen]="showRefundModal()" (didDismiss)="showRefundModal.set(false)">
        <ng-template>
          <ion-header>
            <ion-toolbar>
              <ion-title>Issue refund</ion-title>
              <ion-buttons slot="end">
                <ion-button (click)="showRefundModal.set(false)">Cancel</ion-button>
              </ion-buttons>
            </ion-toolbar>
          </ion-header>
          <ion-content class="ion-padding">
            <ion-list>
              <ion-item>
                <ion-input
                  label="Amount ($)"
                  labelPlacement="stacked"
                  type="number"
                  [(ngModel)]="refund.amountPeso"
                />
              </ion-item>
              <ion-item><ion-input label="Reason" labelPlacement="stacked" [(ngModel)]="refund.reason" /></ion-item>
            </ion-list>
            <ion-text color="medium">
              <p><small>Remaining refundable: {{ '$' + remainingPeso() }}</small></p>
            </ion-text>
            <ion-button expand="block" (click)="confirmRefund()" [disabled]="busy()">
              {{ busy() ? 'Refunding…' : 'Issue refund' }}
            </ion-button>
          </ion-content>
        </ng-template>
      </ion-modal>
    </ion-content>
  `,
  styles: [`
    .customization-text { font-style: italic; color: var(--lokal-ink-muted, #9a9a98); margin-top: 4px; }
    .customization-thumb { display: block; margin-top: 6px; max-width: 120px; max-height: 120px; object-fit: cover; border: 1px solid var(--lokal-border, #d9d8d2); }
  `],
})
export class AdminOrderDetailPage implements OnInit {
  private orders$ = inject(OrdersService);
  private route = inject(ActivatedRoute);
  private toast = inject(ToastController);

  order = signal<Order | null>(null);
  loading = signal(true);
  busy = signal(false);
  showShipModal = signal(false);
  showRefundModal = signal(false);
  ship = { number: '', carrier: '' };
  refund = { amountPeso: 0, reason: '' };

  nextActions(): string[] {
    const s = this.order()?.status;
    return s ? (NEXT[s] ?? []) : [];
  }

  canRefund(): boolean {
    const o = this.order();
    if (!o) return false;
    if (o.status === 'cancelled' || o.status === 'refunded') return false;
    return o.totalCents - o.refundedAmountCents > 0;
  }

  remainingPeso(): string {
    const o = this.order();
    if (!o) return '0.00';
    return ((o.totalCents - o.refundedAmountCents) / 100).toFixed(2);
  }

  async ngOnInit() {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) { this.loading.set(false); return; }
    try {
      this.order.set(await this.orders$.adminGetOrder(id));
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

  async setStatus(status: string) {
    const o = this.order();
    if (!o) return;
    try {
      const updated = await this.orders$.adminUpdateOrderStatus(o.id, { status });
      this.order.set(updated);
    } catch (err) {
      const t = await this.toast.create({ message: err instanceof Error ? err.message : 'Update failed', duration: 3000, color: 'danger' });
      await t.present();
    }
  }

  openShipModal() {
    this.refund.amountPeso = 0;
    this.ship = { number: '', carrier: '' };
    this.showShipModal.set(true);
  }

  async confirmShip() {
    const o = this.order();
    if (!o) return;
    try {
      const updated = await this.orders$.adminUpdateOrderStatus(o.id, {
        status: 'shipped',
        trackingNumber: this.ship.number || undefined,
        trackingCarrier: this.ship.carrier || undefined,
      });
      this.order.set(updated);
      this.showShipModal.set(false);
    } catch (err) {
      const t = await this.toast.create({ message: err instanceof Error ? err.message : 'Update failed', duration: 3000, color: 'danger' });
      await t.present();
    }
  }

  openRefundModal() {
    const o = this.order();
    if (!o) return;
    this.refund = { amountPeso: (o.totalCents - o.refundedAmountCents) / 100, reason: '' };
    this.showRefundModal.set(true);
  }

  async confirmRefund() {
    const o = this.order();
    if (!o) return;
    this.busy.set(true);
    try {
      const updated = await this.orders$.createRefundOnOrder(o.id, {
        amountCents: Math.round((Number(this.refund.amountPeso) || 0) * 100),
        reason: this.refund.reason || undefined,
      });
      this.order.set(updated);
      this.showRefundModal.set(false);
    } catch (err) {
      const t = await this.toast.create({ message: err instanceof Error ? err.message : 'Refund failed', duration: 3000, color: 'danger' });
      await t.present();
    } finally {
      this.busy.set(false);
    }
  }
}
