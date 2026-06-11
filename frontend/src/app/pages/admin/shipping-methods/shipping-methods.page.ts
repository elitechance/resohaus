import { Component, inject, signal, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  IonContent, IonHeader, IonTitle, IonToolbar, IonButtons, IonBackButton,
  IonButton, IonList, IonItem, IonLabel, IonInput, IonText, IonBadge,
  IonCard, IonCardHeader, IonCardTitle, IonCardContent,
  IonItemSliding, IonItemOptions, IonItemOption,
  ToastController,
} from '@ionic/angular/standalone';
import { PolishService, ShippingMethod } from '../../../services/polish.service';
import { MoneyPipe } from '@resohaus/ui';
import { PageHeaderComponent } from '../../../shell/page-header.component';

@Component({
  selector: 'resohaus-admin-shipping-methods-page',
  standalone: true,
  imports: [
    FormsModule,
    PageHeaderComponent,
    IonContent, IonHeader, IonTitle, IonToolbar, IonButtons, IonBackButton,
    IonButton, IonList, IonItem, IonLabel, IonInput, IonText, IonBadge,
    IonCard, IonCardHeader, IonCardTitle, IonCardContent,
    IonItemSliding, IonItemOptions, IonItemOption,
    MoneyPipe,
  ],
  template: `
    <resohaus-page-header>
      <ion-back-button toolbar-start defaultHref="/admin" />
    </resohaus-page-header>
    <ion-content class="ion-padding">
      <h1 class="page-title">Admin · Shipping methods</h1>
      <ion-card>
        <ion-card-header><ion-card-title>Methods</ion-card-title></ion-card-header>
        <ion-card-content>
          @if (loading()) {
            <ion-text>Loading…</ion-text>
          } @else if (methods().length === 0) {
            <ion-text>No methods.</ion-text>
          } @else {
            <ion-list>
              @for (m of methods(); track m.id) {
                <ion-item-sliding>
                  <ion-item>
                    <ion-label>
                      <h3>
                        {{ m.name }}
                        @if (!m.isActive) { <ion-badge color="medium">Inactive</ion-badge> }
                      </h3>
                      <p>{{ m.priceCents | money:'USD' }} · {{ m.conditions || '(no conditions)' }}</p>
                    </ion-label>
                  </ion-item>
                  <ion-item-options side="end">
                    <ion-item-option color="danger" (click)="del(m.id)">Disable</ion-item-option>
                  </ion-item-options>
                </ion-item-sliding>
              }
            </ion-list>
          }
        </ion-card-content>
      </ion-card>

      <ion-card>
        <ion-card-header><ion-card-title>New method</ion-card-title></ion-card-header>
        <ion-card-content>
          <ion-list>
            <ion-item><ion-input label="Name" labelPlacement="stacked" [(ngModel)]="form.name" /></ion-item>
            <ion-item>
              <ion-input
                label="Price ($)"
                labelPlacement="stacked"
                type="number"
                [(ngModel)]="form.pricePeso"
              />
            </ion-item>
            <ion-item>
              <ion-input
                label="Conditions JSON (optional)"
                labelPlacement="stacked"
                placeholder='{"country":"PH","min_subtotal_cents":100000}'
                [(ngModel)]="form.conditionsJson"
              />
            </ion-item>
          </ion-list>
          <ion-button expand="block" (click)="add()" [disabled]="!form.name">Add</ion-button>
        </ion-card-content>
      </ion-card>
    </ion-content>
  `,
})
export class AdminShippingMethodsPage implements OnInit {
  private polish = inject(PolishService);
  private toast = inject(ToastController);

  methods = signal<ShippingMethod[]>([]);
  loading = signal(true);
  form = { name: '', pricePeso: 0, conditionsJson: '' };

  async ngOnInit() { await this.refresh(); }

  async refresh() {
    this.loading.set(true);
    try { this.methods.set(await this.polish.listShippingMethods()); }
    finally { this.loading.set(false); }
  }

  async add() {
    try {
      await this.polish.createShippingMethod({
        name: this.form.name,
        priceCents: Math.round((Number(this.form.pricePeso) || 0) * 100),
        conditionsJson: this.form.conditionsJson || undefined,
      });
      this.form = { name: '', pricePeso: 0, conditionsJson: '' };
      await this.refresh();
    } catch (err) {
      const t = await this.toast.create({ message: err instanceof Error ? err.message : 'Add failed', duration: 3000, color: 'danger' });
      await t.present();
    }
  }

  async del(id: string) {
    await this.polish.removeShippingMethod(id);
    await this.refresh();
  }
}
