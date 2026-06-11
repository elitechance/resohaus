import { Component, inject, signal, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  IonContent, IonHeader, IonTitle, IonToolbar, IonButtons, IonBackButton,
  IonButton, IonList, IonItem, IonInput, IonText,
  IonCard, IonCardHeader, IonCardTitle, IonCardContent,
  ToastController,
} from '@ionic/angular/standalone';
import { PolishService, ShopSettings } from '../../../services/polish.service';
import { applyTheme } from '../../../theme/apply-theme';
import { PageHeaderComponent } from '../../../shell/page-header.component';

@Component({
  selector: 'resohaus-admin-shop-settings-page',
  standalone: true,
  imports: [
    FormsModule,
    PageHeaderComponent,
    IonContent, IonHeader, IonTitle, IonToolbar, IonButtons, IonBackButton,
    IonButton, IonList, IonItem, IonInput, IonText,
    IonCard, IonCardHeader, IonCardTitle, IonCardContent,
  ],
  template: `
    <resohaus-page-header>
      <ion-back-button toolbar-start defaultHref="/admin" />
    </resohaus-page-header>
    <ion-content class="ion-padding">
      <h1 class="page-title">Admin · Shop settings</h1>
      @if (loading()) {
        <ion-text>Loading…</ion-text>
      } @else if (form()) {
        @let f = form()!;
        <ion-card>
          <ion-card-header><ion-card-title>Shop</ion-card-title></ion-card-header>
          <ion-card-content>
            <ion-list>
              <ion-item><ion-input label="Shop name" labelPlacement="stacked" [(ngModel)]="f.shopName" /></ion-item>
              <ion-item><ion-input label="Support email" labelPlacement="stacked" type="email" [(ngModel)]="f.supportEmail" /></ion-item>
              <ion-item><ion-input label="Support phone" labelPlacement="stacked" [(ngModel)]="f.supportPhone" /></ion-item>
            </ion-list>
          </ion-card-content>
        </ion-card>

        <ion-card>
          <ion-card-header><ion-card-title>Tax & inventory</ion-card-title></ion-card-header>
          <ion-card-content>
            <ion-list>
              <ion-item><ion-input label="Tax rate (basis points; 1200 = 12%)" labelPlacement="stacked" type="number" [(ngModel)]="f.taxRateBps" /></ion-item>
              <ion-item><ion-input label="Inventory reservation TTL (seconds)" labelPlacement="stacked" type="number" [(ngModel)]="f.inventoryReservationTtlSeconds" /></ion-item>
            </ion-list>
          </ion-card-content>
        </ion-card>

        <ion-card>
          <ion-card-header><ion-card-title>Theme</ion-card-title></ion-card-header>
          <ion-card-content>
            <ion-list>
              <ion-item><ion-input label="Primary (#hex)" labelPlacement="stacked" [(ngModel)]="f.themePrimary" /></ion-item>
              <ion-item><ion-input label="Background" labelPlacement="stacked" [(ngModel)]="f.themeBg" /></ion-item>
              <ion-item><ion-input label="Surface" labelPlacement="stacked" [(ngModel)]="f.themeSurface" /></ion-item>
              <ion-item><ion-input label="Ink" labelPlacement="stacked" [(ngModel)]="f.themeInk" /></ion-item>
            </ion-list>
          </ion-card-content>
        </ion-card>

        <ion-card>
          <ion-card-header><ion-card-title>Address</ion-card-title></ion-card-header>
          <ion-card-content>
            <ion-list>
              <ion-item><ion-input label="Line 1" labelPlacement="stacked" [(ngModel)]="f.addressLine1" /></ion-item>
              <ion-item><ion-input label="City" labelPlacement="stacked" [(ngModel)]="f.city" /></ion-item>
              <ion-item><ion-input label="Region" labelPlacement="stacked" [(ngModel)]="f.region" /></ion-item>
              <ion-item><ion-input label="Postal" labelPlacement="stacked" [(ngModel)]="f.postal" /></ion-item>
              <ion-item><ion-input label="Country (ISO)" labelPlacement="stacked" [(ngModel)]="f.country" /></ion-item>
            </ion-list>
          </ion-card-content>
        </ion-card>

        <ion-card>
          <ion-card-header><ion-card-title>Storefront hero (splash)</ion-card-title></ion-card-header>
          <ion-card-content>
            <ion-list>
              <ion-item><ion-input label="Image URL" labelPlacement="stacked" placeholder="https://example.com/hero.jpg" [(ngModel)]="f.heroImageUrl" /></ion-item>
              <ion-item><ion-input label="Title" labelPlacement="stacked" placeholder="Resohaus" [(ngModel)]="f.heroTitle" /></ion-item>
              <ion-item><ion-input label="Tagline" labelPlacement="stacked" placeholder="Goods, made considered." [(ngModel)]="f.heroTagline" /></ion-item>
            </ion-list>
            @if (f.heroImageUrl) {
              <div class="hero-preview">
                <img [src]="f.heroImageUrl" alt="Hero preview" />
              </div>
            }
          </ion-card-content>
        </ion-card>

        <ion-card>
          <ion-card-header><ion-card-title>Social media (storefront footer)</ion-card-title></ion-card-header>
          <ion-card-content>
            <ion-list>
              <ion-item><ion-input label="Instagram URL" labelPlacement="stacked" placeholder="https://instagram.com/yourshop" [(ngModel)]="f.socialInstagram" /></ion-item>
              <ion-item><ion-input label="TikTok URL" labelPlacement="stacked" placeholder="https://tiktok.com/@yourshop" [(ngModel)]="f.socialTiktok" /></ion-item>
              <ion-item><ion-input label="X (Twitter) URL" labelPlacement="stacked" placeholder="https://x.com/yourshop" [(ngModel)]="f.socialX" /></ion-item>
            </ion-list>
          </ion-card-content>
        </ion-card>

        <ion-button expand="block" (click)="save()" [disabled]="saving()">
          {{ saving() ? 'Saving…' : 'Save' }}
        </ion-button>
      }
    </ion-content>
  `,
  styles: [`
    .hero-preview {
      margin-top: 12px;
      border: 1px solid var(--lokal-border, #d9d8d2);
      border-radius: var(--lokal-radius, 4px);
      overflow: hidden;
      max-height: 220px;
    }
    .hero-preview img {
      width: 100%;
      height: 100%;
      max-height: 220px;
      object-fit: cover;
      display: block;
    }
  `],
})
export class AdminShopSettingsPage implements OnInit {
  private polish = inject(PolishService);
  private toast = inject(ToastController);

  loading = signal(true);
  saving = signal(false);
  form = signal<ShopSettings | null>(null);

  async ngOnInit() {
    try { this.form.set(await this.polish.getSettings()); }
    finally { this.loading.set(false); }
  }

  async save() {
    const f = this.form();
    if (!f) return;
    this.saving.set(true);
    try {
      const next = await this.polish.updateSettings({
        shopName: f.shopName,
        taxRateBps: Number(f.taxRateBps),
        inventoryReservationTtlSeconds: Number(f.inventoryReservationTtlSeconds),
        themePrimary: f.themePrimary,
        themeBg: f.themeBg,
        themeSurface: f.themeSurface,
        themeInk: f.themeInk,
        supportEmail: f.supportEmail,
        supportPhone: f.supportPhone,
        addressLine1: f.addressLine1,
        city: f.city,
        region: f.region,
        postal: f.postal,
        country: f.country,
        socialInstagram: f.socialInstagram,
        socialTiktok: f.socialTiktok,
        socialX: f.socialX,
        heroImageUrl: f.heroImageUrl,
        heroTitle: f.heroTitle,
        heroTagline: f.heroTagline,
      });
      this.form.set(next);
      applyTheme({ primary: next.themePrimary, bg: next.themeBg, surface: next.themeSurface, ink: next.themeInk });
      const t = await this.toast.create({ message: 'Saved', duration: 1500, color: 'success' });
      await t.present();
    } catch (err) {
      const t = await this.toast.create({ message: err instanceof Error ? err.message : 'Save failed', duration: 3000, color: 'danger' });
      await t.present();
    } finally {
      this.saving.set(false);
    }
  }
}
