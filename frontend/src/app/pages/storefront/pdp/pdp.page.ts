import { Component, inject, signal, OnInit, computed } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import {
  IonButton,
  IonChip,
  IonLabel,
  IonText,
  IonGrid,
  IonRow,
  IonCol,
  IonBadge,
  IonTextarea,
  ToastController,
} from '@ionic/angular/standalone';
import { PriceComponent } from '@resohaus/ui';
import { CatalogService, Product, ProductVariant } from '../../../services/catalog.service';
import { CartService } from '../../../services/cart.service';

@Component({
  selector: 'resohaus-pdp-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    IonButton,
    IonChip,
    IonLabel,
    IonText,
    IonGrid,
    IonRow,
    IonCol,
    IonBadge,
    IonTextarea,
    PriceComponent,
  ],
  template: `
    <div class="page ion-padding">
      <a class="back-link" routerLink="/products">← Back to products</a>
      @if (loading()) {
        <ion-text>Loading…</ion-text>
      } @else if (!product()) {
        <ion-text>
          <h2>Not found</h2>
          <p>This product doesn't exist or has been archived.</p>
        </ion-text>
      } @else {
        <ion-grid>
          <ion-row>
            <ion-col size="12" sizeSm="6" sizeMd="5" sizeLg="4">
              @if (mainImageUrl()) {
                <img [src]="mainImageUrl()" alt="" class="main" />
              }
              @if (product()!.images.length > 1) {
                <div class="thumbs">
                  @for (img of product()!.images; track img.id; let i = $index) {
                    <img
                      [src]="img.url"
                      [alt]="img.altText || product()!.name"
                      [class.active]="mainImageIdx() === i"
                      (click)="mainImageIdx.set(i)"
                    />
                  }
                </div>
              }
            </ion-col>
            <ion-col size="12" sizeSm="6" sizeMd="7" sizeLg="8">
              <h1>{{ product()!.name }}</h1>
              @if (product()!.tagline) {
                <ion-text color="medium"><p>{{ product()!.tagline }}</p></ion-text>
              }
              <resohaus-price
                [cents]="selectedVariantPrice()"
                [currency]="product()!.currency"
              />
              @if (product()!.variants.length > 0) {
                <div class="variant-picker">
                  @for (v of product()!.variants; track v.id) {
                    <ion-chip
                      [color]="selectedVariantId() === v.id ? 'primary' : 'medium'"
                      (click)="selectedVariantId.set(v.id)"
                    >
                      <ion-label>{{ v.optionLabel }}</ion-label>
                    </ion-chip>
                  }
                </div>
              }
              @if (product()!.description) {
                <ion-text>
                  <p class="description">{{ product()!.description }}</p>
                </ion-text>
              }
              @if (product()!.isCustomizable) {
                <div class="customization">
                  <h3>Personalisation</h3>
                  @if (product()!.customizationTextEnabled) {
                    <ion-textarea
                      label="Customization message"
                      labelPlacement="stacked"
                      placeholder="Add customization here."
                      [autoGrow]="true"
                      [maxlength]="500"
                      [value]="customizationText()"
                      (ionInput)="onCustomizationInput($event.detail.value)"
                    />
                  }
                  @if (product()!.customizationPhotoEnabled) {
                    <label class="photo-input">
                      <span>{{ product()!.customizationTextEnabled ? 'Reference photo (optional)' : 'Photo (optional)' }}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        (change)="onPhotoPicked($event)"
                      />
                      @if (uploadedPhotoUrl()) {
                        <img [src]="uploadedPhotoUrl()!" alt="customization preview" class="photo-preview" />
                      }
                    </label>
                  }
                </div>
              }
              <ion-button
                expand="block"
                class="ion-margin-top"
                (click)="addToCart()"
                [disabled]="!canAddToCart() || busy()"
              >
                {{ busy() ? 'Adding…' : 'Add to cart' }}
              </ion-button>
              @if (product()!.categories.length > 0) {
                <div class="cats ion-margin-top">
                  @for (c of product()!.categories; track c.id) {
                    <ion-badge color="light">{{ c.name }}</ion-badge>
                  }
                </div>
              }
            </ion-col>
          </ion-row>
        </ion-grid>
      }
    </div>
  `,
  styles: [`
    .back-link { display: inline-block; padding: 8px 0; color: var(--lokal-ink-muted, #9a9a98); text-decoration: none; font-size: 0.85rem; }
    .back-link:hover { color: var(--lokal-ink, #6c6c6a); }
    h1 { font-size: 1.5rem; font-weight: 500; letter-spacing: 0.02em; margin: 8px 0 12px; }
    .main { width: 100%; max-width: 360px; aspect-ratio: 1; object-fit: cover; border-radius: var(--lokal-radius, 4px); border: 1px solid var(--lokal-border, #d9d8d2); }
    .thumbs { display: flex; gap: 8px; margin-top: 8px; }
    .thumbs img {
      width: 56px; height: 56px; object-fit: cover; cursor: pointer; opacity: 0.6;
      border: 1px solid var(--lokal-border, #d9d8d2);
      border-radius: 0;
    }
    .thumbs img.active { opacity: 1; border-color: var(--lokal-ink, #6c6c6a); }
    .variant-picker {
      display: flex; flex-wrap: wrap; gap: var(--lokal-gap-sm, 8px);
      margin: 16px 0 20px;
    }
    .variant-picker ion-chip {
      --background: transparent;
      border: 1px solid var(--lokal-border, #d9d8d2);
      border-radius: 0;
      height: 36px;
      font-weight: 500;
      font-size: 0.85rem;
      text-transform: none;
      letter-spacing: 0;
      color: var(--lokal-ink, #6c6c6a);
    }
    .variant-picker ion-chip[color="primary"] {
      border-color: var(--lokal-primary, #6c6c6a);
      --background: var(--lokal-primary, #6c6c6a);
      --color: var(--lokal-primary-contrast, #ffffff);
    }
    resohaus-price { display: block; font-size: 1.25rem; font-weight: 600; font-variant-numeric: tabular-nums; margin: 8px 0; }
    .description { white-space: pre-wrap; line-height: 1.6; max-width: 60ch; color: var(--lokal-ink, #6c6c6a); }
    .cats { display: flex; gap: var(--lokal-gap-xs, 4px); flex-wrap: wrap; }
    .cats ion-badge {
      background: transparent;
      color: var(--lokal-ink-muted, #9a9a98);
      border: 1px solid var(--lokal-border, #d9d8d2);
      border-radius: 0;
      font-weight: 400;
      font-size: 0.7rem;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      padding: 4px 8px;
    }
    .customization {
      margin: 16px 0;
      padding: 16px;
      border: 1px solid var(--lokal-border, #d9d8d2);
      border-radius: var(--lokal-radius, 4px);
    }
    .customization h3 {
      margin: 0 0 12px;
      font-size: 0.85rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--lokal-ink, #6c6c6a);
    }
    .photo-input {
      display: block;
      margin-top: 12px;
      font-size: 0.85rem;
      color: var(--lokal-ink-muted, #9a9a98);
    }
    .photo-input span { display: block; margin-bottom: 4px; }
    .photo-preview {
      display: block;
      margin-top: 8px;
      max-width: 160px;
      max-height: 160px;
      object-fit: cover;
      border: 1px solid var(--lokal-border, #d9d8d2);
    }
  `],
})
export class PdpPage implements OnInit {
  private catalog = inject(CatalogService);
  private cartSvc = inject(CartService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private toast = inject(ToastController);

  product = signal<Product | null>(null);
  loading = signal(true);
  busy = signal(false);
  selectedVariantId = signal<string | null>(null);
  mainImageIdx = signal(0);

  customizationText = signal('');
  uploadedPhotoAssetId = signal<string | null>(null);
  uploadedPhotoUrl = signal<string | null>(null);

  canAddToCart = computed(() => {
    const p = this.product();
    if (!p || !this.selectedVariantId()) return false;
    // Text mode is always required when enabled.
    if (p.customizationTextEnabled && this.customizationText().trim().length === 0) return false;
    return true;
  });

  onCustomizationInput(value: string | null | undefined) {
    this.customizationText.set((value ?? '').toString());
  }

  selectedVariantPrice = computed(() => {
    const p = this.product();
    if (!p) return 0;
    const v = p.variants.find((x: ProductVariant) => x.id === this.selectedVariantId());
    return v?.priceCents ?? p.basePriceCents;
  });

  mainImageUrl = computed(() => {
    const p = this.product();
    if (!p || p.images.length === 0) return null;
    return p.images[this.mainImageIdx()]?.url ?? p.images[0].url;
  });

  async ngOnInit() {
    const slug = this.route.snapshot.paramMap.get('slug');
    if (!slug) {
      this.loading.set(false);
      return;
    }
    try {
      const p = await this.catalog.getProduct(slug);
      this.product.set(p);
      if (p && p.variants.length > 0) {
        this.selectedVariantId.set(p.variants[0].id);
      }
    } finally {
      this.loading.set(false);
    }
  }

  async onPhotoPicked(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      const t = await this.toast.create({ message: 'Photo too large (max 2MB)', duration: 2500, color: 'danger' });
      await t.present();
      input.value = '';
      return;
    }
    try {
      const base64 = await fileToBase64(file);
      const { assetId, url } = await this.cartSvc.addCustomizationPhoto({
        fileName: file.name,
        mimeType: file.type,
        base64Data: base64,
      });
      this.uploadedPhotoAssetId.set(assetId);
      this.uploadedPhotoUrl.set(url);
    } catch (err) {
      const t = await this.toast.create({
        message: err instanceof Error ? err.message : 'Photo upload failed',
        duration: 3000,
        color: 'danger',
      });
      await t.present();
    }
  }

  async addToCart() {
    const variantId = this.selectedVariantId();
    if (!variantId) return;
    const p = this.product();
    if (!p) return;
    this.busy.set(true);
    try {
      // Build the customization payload only with the modes the product opts into.
      let customization: { text: string; photoAssetId?: string } | undefined;
      if (p.customizationTextEnabled || p.customizationPhotoEnabled) {
        customization = {
          text: p.customizationTextEnabled ? this.customizationText().trim() : '',
          photoAssetId: p.customizationPhotoEnabled
            ? this.uploadedPhotoAssetId() ?? undefined
            : undefined,
        };
      }
      const result = await this.cartSvc.addToCart(variantId, 1, customization);
      if ('__typename' in result && result.__typename === 'OutOfStock') {
        const t = await this.toast.create({
          message: `Out of stock (only ${(result as { available: number }).available} available)`,
          duration: 2500,
          color: 'warning',
        });
        await t.present();
      } else {
        await this.router.navigateByUrl('/cart');
      }
    } catch (err) {
      const t = await this.toast.create({
        message: err instanceof Error ? err.message : 'Add to cart failed',
        duration: 2500,
        color: 'danger',
      });
      await t.present();
    } finally {
      this.busy.set(false);
    }
  }
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error ?? new Error('FileReader failed'));
    reader.readAsDataURL(file);
  });
}
