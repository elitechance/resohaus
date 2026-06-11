import { Component, inject, signal, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  IonContent, IonHeader, IonTitle, IonToolbar, IonButtons, IonBackButton,
  IonButton, IonList, IonItem, IonLabel, IonInput, IonSelect, IonSelectOption,
  IonText, IonBadge, IonItemSliding, IonItemOptions, IonItemOption,
  IonCard, IonCardHeader, IonCardTitle, IonCardContent,
  ToastController,
} from '@ionic/angular/standalone';
import { OrdersService, Address } from '../../../services/orders.service';
import { PageHeaderComponent } from '../../../shell/page-header.component';

@Component({
  selector: 'resohaus-account-addresses-page',
  standalone: true,
  imports: [
    FormsModule,
    PageHeaderComponent,
    IonContent, IonHeader, IonTitle, IonToolbar, IonButtons, IonBackButton,
    IonButton, IonList, IonItem, IonLabel, IonInput, IonSelect, IonSelectOption,
    IonText, IonBadge, IonItemSliding, IonItemOptions, IonItemOption,
    IonCard, IonCardHeader, IonCardTitle, IonCardContent,
  ],
  template: `
    <resohaus-page-header>
      <ion-back-button toolbar-start defaultHref="/account" />
    </resohaus-page-header>
    <ion-content class="ion-padding">
      <h1 class="page-title">Addresses</h1>
      <ion-card>
        <ion-card-header><ion-card-title>Saved addresses</ion-card-title></ion-card-header>
        <ion-card-content>
          @if (loading()) {
            <ion-text>Loading…</ion-text>
          } @else if (addresses().length === 0) {
            <ion-text>No addresses yet.</ion-text>
          } @else {
            <ion-list>
              @for (a of addresses(); track a.id) {
                <ion-item-sliding>
                  <ion-item button (click)="setDefault(a)">
                    <ion-label>
                      <h3>
                        {{ a.line1 }}{{ a.line2 ? ', ' + a.line2 : '' }}
                        @if (a.isDefault) {
                          <ion-badge color="success">Default</ion-badge>
                        }
                      </h3>
                      <p>{{ a.city }}{{ a.region ? ', ' + a.region : '' }} {{ a.postal }} · {{ a.country }} ({{ a.kind }})</p>
                    </ion-label>
                  </ion-item>
                  <ion-item-options side="end">
                    <ion-item-option color="danger" (click)="del(a.id)">Delete</ion-item-option>
                  </ion-item-options>
                </ion-item-sliding>
              }
            </ion-list>
          }
        </ion-card-content>
      </ion-card>

      <ion-card>
        <ion-card-header><ion-card-title>Add address</ion-card-title></ion-card-header>
        <ion-card-content>
          <ion-list>
            <ion-item>
              <ion-select label="Kind" labelPlacement="stacked" [(ngModel)]="form.kind">
                <ion-select-option value="shipping">Shipping</ion-select-option>
                <ion-select-option value="billing">Billing</ion-select-option>
              </ion-select>
            </ion-item>
            <ion-item><ion-input label="Line 1" labelPlacement="stacked" [(ngModel)]="form.line1" /></ion-item>
            <ion-item><ion-input label="Line 2" labelPlacement="stacked" [(ngModel)]="form.line2" /></ion-item>
            <ion-item><ion-input label="City" labelPlacement="stacked" [(ngModel)]="form.city" /></ion-item>
            <ion-item><ion-input label="Region" labelPlacement="stacked" [(ngModel)]="form.region" /></ion-item>
            <ion-item><ion-input label="Postal" labelPlacement="stacked" [(ngModel)]="form.postal" /></ion-item>
            <ion-item><ion-input label="Country" labelPlacement="stacked" [(ngModel)]="form.country" /></ion-item>
          </ion-list>
          <ion-button expand="block" (click)="add()" [disabled]="!valid()">Add address</ion-button>
        </ion-card-content>
      </ion-card>
    </ion-content>
  `,
})
export class AccountAddressesPage implements OnInit {
  private orders$ = inject(OrdersService);
  private toast = inject(ToastController);

  addresses = signal<Address[]>([]);
  loading = signal(true);
  form = {
    kind: 'shipping' as 'shipping' | 'billing',
    line1: '', line2: '', city: '', region: '', postal: '', country: 'PH',
  };

  async ngOnInit() { await this.refresh(); }

  async refresh() {
    this.loading.set(true);
    try { this.addresses.set(await this.orders$.listMyAddresses()); }
    finally { this.loading.set(false); }
  }

  valid(): boolean {
    return !!(this.form.line1 && this.form.city && this.form.postal && this.form.country);
  }

  async add() {
    try {
      await this.orders$.createAddress({
        kind: this.form.kind,
        line1: this.form.line1,
        line2: this.form.line2 || null,
        city: this.form.city,
        region: this.form.region || null,
        postal: this.form.postal,
        country: this.form.country,
        isDefault: false,
      });
      this.form = { kind: 'shipping', line1: '', line2: '', city: '', region: '', postal: '', country: 'PH' };
      await this.refresh();
    } catch (err) {
      const t = await this.toast.create({ message: err instanceof Error ? err.message : 'Add failed', duration: 3000, color: 'danger' });
      await t.present();
    }
  }

  async setDefault(a: Address) {
    if (a.isDefault) return;
    await this.orders$.updateAddress(a.id, { isDefault: true });
    await this.refresh();
  }

  async del(id: string) {
    await this.orders$.removeAddress(id);
    await this.refresh();
  }
}
