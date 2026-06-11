import { Component, inject, signal, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  IonContent, IonHeader, IonTitle, IonToolbar, IonButtons, IonBackButton,
  IonButton, IonList, IonItem, IonLabel, IonInput, IonSelect, IonSelectOption,
  IonText, IonCard, IonCardHeader, IonCardTitle, IonCardContent,
  IonItemSliding, IonItemOptions, IonItemOption,
  ToastController,
} from '@ionic/angular/standalone';
import { PolishService, DiscountCode } from '../../../services/polish.service';
import { MoneyPipe } from '@resohaus/ui';
import { PageHeaderComponent } from '../../../shell/page-header.component';

@Component({
  selector: 'resohaus-admin-discount-codes-page',
  standalone: true,
  imports: [
    FormsModule,
    PageHeaderComponent,
    IonContent, IonHeader, IonTitle, IonToolbar, IonButtons, IonBackButton,
    IonButton, IonList, IonItem, IonLabel, IonInput, IonSelect, IonSelectOption,
    IonText, IonCard, IonCardHeader, IonCardTitle, IonCardContent,
    IonItemSliding, IonItemOptions, IonItemOption,
    MoneyPipe,
  ],
  template: `
    <resohaus-page-header>
      <ion-back-button toolbar-start defaultHref="/admin" />
    </resohaus-page-header>
    <ion-content class="ion-padding">
      <h1 class="page-title">Admin · Discount codes</h1>
      <ion-card>
        <ion-card-header><ion-card-title>Active codes</ion-card-title></ion-card-header>
        <ion-card-content>
          @if (loading()) {
            <ion-text>Loading…</ion-text>
          } @else if (codes().length === 0) {
            <ion-text>No active discount codes.</ion-text>
          } @else {
            <ion-list>
              @for (c of codes(); track c.id) {
                <ion-item-sliding>
                  <ion-item>
                    <ion-label>
                      <h3>{{ c.code }}</h3>
                      <p>
                        {{ c.type === 'percent' ? c.value + '% off' : (c.value | money:'USD') + ' off' }}
                        · used {{ c.usedCount }}{{ c.usageLimit ? '/' + c.usageLimit : '' }}
                      </p>
                    </ion-label>
                  </ion-item>
                  <ion-item-options side="end">
                    <ion-item-option color="danger" (click)="del(c.id)">Deactivate</ion-item-option>
                  </ion-item-options>
                </ion-item-sliding>
              }
            </ion-list>
          }
        </ion-card-content>
      </ion-card>

      <ion-card>
        <ion-card-header><ion-card-title>New code</ion-card-title></ion-card-header>
        <ion-card-content>
          <ion-list>
            <ion-item><ion-input label="Code" labelPlacement="stacked" [(ngModel)]="form.code" /></ion-item>
            <ion-item>
              <ion-select label="Type" labelPlacement="stacked" [(ngModel)]="form.type">
                <ion-select-option value="percent">Percent</ion-select-option>
                <ion-select-option value="fixed">Fixed (cents)</ion-select-option>
              </ion-select>
            </ion-item>
            <ion-item><ion-input label="Value" labelPlacement="stacked" type="number" [(ngModel)]="form.value" /></ion-item>
            <ion-item><ion-input label="Usage limit (optional)" labelPlacement="stacked" type="number" [(ngModel)]="form.usageLimit" /></ion-item>
          </ion-list>
          <ion-button expand="block" (click)="add()" [disabled]="!form.code || !form.value">Add</ion-button>
        </ion-card-content>
      </ion-card>
    </ion-content>
  `,
})
export class AdminDiscountCodesPage implements OnInit {
  private polish = inject(PolishService);
  private toast = inject(ToastController);

  codes = signal<DiscountCode[]>([]);
  loading = signal(true);
  form = { code: '', type: 'percent' as 'percent' | 'fixed', value: 10, usageLimit: 0 };

  async ngOnInit() { await this.refresh(); }

  async refresh() {
    this.loading.set(true);
    try { this.codes.set(await this.polish.listDiscountCodes(true)); }
    finally { this.loading.set(false); }
  }

  async add() {
    try {
      await this.polish.createDiscountCode({
        code: this.form.code,
        type: this.form.type,
        value: Number(this.form.value),
        usageLimit: this.form.usageLimit > 0 ? Number(this.form.usageLimit) : undefined,
      });
      this.form = { code: '', type: 'percent', value: 10, usageLimit: 0 };
      await this.refresh();
    } catch (err) {
      const t = await this.toast.create({ message: err instanceof Error ? err.message : 'Add failed', duration: 3000, color: 'danger' });
      await t.present();
    }
  }

  async del(id: string) {
    await this.polish.removeDiscountCode(id);
    await this.refresh();
  }
}
