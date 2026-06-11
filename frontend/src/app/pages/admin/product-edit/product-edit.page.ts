import { Component, inject, signal, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import {
  IonContent,
  IonHeader,
  IonTitle,
  IonToolbar,
  IonButtons,
  IonBackButton,
  IonButton,
  IonList,
  IonItem,
  IonLabel,
  IonInput,
  IonTextarea,
  IonSelect,
  IonSelectOption,
  IonText,
  IonCard,
  IonCardHeader,
  IonCardTitle,
  IonCardContent,
  IonItemSliding,
  IonItemOptions,
  IonItemOption,
  IonBadge,
  IonCheckbox,
  ToastController,
} from '@ionic/angular/standalone';
import {
  CatalogService,
  Product,
  ProductVariant,
  Category,
} from '../../../services/catalog.service';
import { MoneyPipe } from '@resohaus/ui';
import { PageHeaderComponent } from '../../../shell/page-header.component';

@Component({
  selector: 'resohaus-admin-product-edit-page',
  standalone: true,
  imports: [
    FormsModule,
    IonContent,
    IonHeader,
    IonTitle,
    IonToolbar,
    IonButtons,
    IonBackButton,
    IonButton,
    IonList,
    IonItem,
    IonLabel,
    IonInput,
    IonTextarea,
    IonSelect,
    IonSelectOption,
    IonText,
    IonCard,
    IonCardHeader,
    IonCardTitle,
    IonCardContent,
    IonItemSliding,
    IonItemOptions,
    IonItemOption,
    IonBadge,
    IonCheckbox,
    MoneyPipe,
    PageHeaderComponent,
  ],
  template: `
    <resohaus-page-header>
      <ion-back-button toolbar-start defaultHref="/admin/products" />
    </resohaus-page-header>
    <ion-content class="ion-padding">
      <h1 class="page-title">{{ product()?.name || 'Loading…' }}</h1>
      @if (loading()) {
        <ion-text>Loading…</ion-text>
      } @else if (!product()) {
        <ion-text><h3>Not found</h3></ion-text>
      } @else {
        <ion-card>
          <ion-card-header>
            <ion-card-title>Details</ion-card-title>
          </ion-card-header>
          <ion-card-content>
            <ion-list>
              <ion-item>
                <ion-input label="Name" labelPlacement="stacked" [(ngModel)]="form.name" />
              </ion-item>
              <ion-item>
                <ion-input label="Slug" labelPlacement="stacked" [(ngModel)]="form.slug" />
              </ion-item>
              <ion-item>
                <ion-input label="Tagline" labelPlacement="stacked" [(ngModel)]="form.tagline" />
              </ion-item>
              <ion-item>
                <ion-textarea label="Description" labelPlacement="stacked" [(ngModel)]="form.description" />
              </ion-item>
              <ion-item>
                <ion-input
                  label="Base price ($)"
                  labelPlacement="stacked"
                  type="number"
                  [(ngModel)]="form.basePricePeso"
                />
              </ion-item>
              <ion-item>
                <ion-select label="Status" labelPlacement="stacked" [(ngModel)]="form.status">
                  <ion-select-option value="draft">Draft</ion-select-option>
                  <ion-select-option value="active">Active</ion-select-option>
                  <ion-select-option value="archived">Archived</ion-select-option>
                </ion-select>
              </ion-item>
              <ion-item lines="none">
                <ion-label position="stacked">Categories</ion-label>
              </ion-item>
              @for (c of categories(); track c.id) {
                <ion-item lines="none">
                  <ion-checkbox
                    labelPlacement="end"
                    justify="start"
                    [checked]="form.categoryIds.includes(c.id)"
                    (ionChange)="toggleCategory(c.id, $event.detail.checked)"
                  >
                    {{ c.name }}
                  </ion-checkbox>
                </ion-item>
              }
              @if (categories().length === 0) {
                <ion-item lines="none">
                  <ion-text color="medium"><small>No categories yet — create some at /admin/categories.</small></ion-text>
                </ion-item>
              }
              <ion-item lines="none">
                <ion-label position="stacked">Customization (optional)</ion-label>
              </ion-item>
              <ion-item lines="none">
                <ion-checkbox
                  labelPlacement="end"
                  justify="start"
                  [(ngModel)]="form.customizationTextEnabled"
                >
                  Customization message (required from customer at add-to-cart)
                </ion-checkbox>
              </ion-item>
              <ion-item lines="none">
                <ion-checkbox
                  labelPlacement="end"
                  justify="start"
                  [(ngModel)]="form.customizationPhotoEnabled"
                >
                  Allow reference photo upload (optional)
                </ion-checkbox>
              </ion-item>
            </ion-list>
            <ion-button expand="block" (click)="save()" [disabled]="busy()">
              {{ busy() ? 'Saving…' : 'Save' }}
            </ion-button>
            @if (product()!.status !== 'archived') {
              <ion-button expand="block" color="medium" (click)="archive()">
                Archive
              </ion-button>
            }
          </ion-card-content>
        </ion-card>

        <ion-card>
          <ion-card-header>
            <ion-card-title>Variants</ion-card-title>
          </ion-card-header>
          <ion-card-content>
            <ion-list>
              @for (v of product()!.variants; track v.id) {
                <ion-item-sliding>
                  <ion-item>
                    <ion-label>
                      <h3>{{ v.optionLabel }}</h3>
                      <p>SKU {{ v.sku }} · {{ v.priceCents | money:'USD' }}</p>
                    </ion-label>
                  </ion-item>
                  <ion-item-options side="end">
                    <ion-item-option color="danger" (click)="deleteVariant(v.id)">
                      Delete
                    </ion-item-option>
                  </ion-item-options>
                </ion-item-sliding>
              }
            </ion-list>
            <ion-list>
              <ion-item>
                <ion-input label="Option label (e.g. Small)" labelPlacement="stacked" [(ngModel)]="newVariant.optionLabel" />
              </ion-item>
              <ion-item>
                <ion-input label="SKU" labelPlacement="stacked" [(ngModel)]="newVariant.sku" />
              </ion-item>
              <ion-item>
                <ion-input
                  label="Price ($)"
                  labelPlacement="stacked"
                  type="number"
                  [(ngModel)]="newVariant.pricePeso"
                />
              </ion-item>
            </ion-list>
            <ion-button
              expand="block"
              (click)="addVariant()"
              [disabled]="!newVariant.optionLabel || !newVariant.sku"
            >
              Add variant
            </ion-button>
          </ion-card-content>
        </ion-card>

        <ion-card>
          <ion-card-header>
            <ion-card-title>Images</ion-card-title>
          </ion-card-header>
          <ion-card-content>
            @if (product()!.images.length === 0) {
              <ion-text color="medium"><p>No images yet.</p></ion-text>
            } @else {
              <div class="image-grid">
                @for (img of product()!.images; track img.id) {
                  <div class="image-tile">
                    <img [src]="img.url" [alt]="img.altText || ''" />
                    <ion-button
                      size="small"
                      color="danger"
                      (click)="removeImage(img.id)"
                    >Remove</ion-button>
                  </div>
                }
              </div>
            }
            <label class="image-upload">
              <span>Upload image (JPEG / PNG / WEBP / GIF, max 5 MB)</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                [disabled]="uploadingImage()"
                (change)="onImagePicked($event)"
              />
              @if (uploadingImage()) {
                <ion-text color="medium"><small>Uploading…</small></ion-text>
              }
            </label>
          </ion-card-content>
        </ion-card>
      }
    </ion-content>
  `,
  styles: [`
    .image-grid { display: flex; flex-wrap: wrap; gap: 8px; }
    .image-tile { display: flex; flex-direction: column; gap: 4px; }
    .image-tile img { width: 100px; height: 100px; object-fit: cover; border: 1px solid var(--lokal-border, #d9d8d2); border-radius: 4px; }
    .image-upload { display: block; margin-top: 16px; padding-top: 12px; border-top: 1px solid var(--lokal-border, #d9d8d2); font-size: 0.85rem; color: var(--lokal-ink-muted, #9a9a98); }
    .image-upload span { display: block; margin-bottom: 6px; }
    .image-upload input[type=file] { font-size: 0.85rem; color: var(--lokal-ink, #6c6c6a); }
  `],
})
export class ProductEditPage implements OnInit {
  private catalog = inject(CatalogService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private toast = inject(ToastController);

  product = signal<Product | null>(null);
  categories = signal<Category[]>([]);
  loading = signal(true);
  busy = signal(false);
  uploadingImage = signal(false);

  form = {
    name: '',
    slug: '',
    tagline: '',
    description: '',
    basePricePeso: 0,
    status: 'draft' as 'draft' | 'active' | 'archived',
    categoryIds: [] as string[],
    customizationTextEnabled: false,
    customizationPhotoEnabled: false,
  };

  newVariant = {
    optionLabel: '',
    sku: '',
    pricePeso: 0,
  };

  async ngOnInit() {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.loading.set(false);
      return;
    }
    try {
      const p = await this.catalog.adminGetProduct(id);
      this.product.set(p);
      if (p) {
        this.form = {
          name: p.name,
          slug: p.slug,
          tagline: p.tagline ?? '',
          description: p.description ?? '',
          basePricePeso: p.basePriceCents / 100,
          status: p.status,
          categoryIds: p.categories.map((c) => c.id),
          customizationTextEnabled: !!p.customizationTextEnabled,
          customizationPhotoEnabled: !!p.customizationPhotoEnabled,
        };
      }
      this.categories.set(await this.catalog.listCategories());
    } finally {
      this.loading.set(false);
    }
  }

  toggleCategory(id: string, checked: boolean) {
    if (checked) {
      if (!this.form.categoryIds.includes(id)) this.form.categoryIds = [...this.form.categoryIds, id];
    } else {
      this.form.categoryIds = this.form.categoryIds.filter((x) => x !== id);
    }
  }

  async save() {
    const p = this.product();
    if (!p) return;
    this.busy.set(true);
    try {
      const updated = await this.catalog.adminUpdateProduct(p.id, {
        name: this.form.name,
        slug: this.form.slug,
        tagline: this.form.tagline || null,
        description: this.form.description || null,
        basePriceCents: Math.round((Number(this.form.basePricePeso) || 0) * 100),
        status: this.form.status,
        categoryIds: this.form.categoryIds,
        customizationTextEnabled: this.form.customizationTextEnabled,
        customizationPhotoEnabled: this.form.customizationPhotoEnabled,
      });
      this.product.set(updated);
      const t = await this.toast.create({ message: 'Saved', duration: 1500, color: 'success' });
      await t.present();
    } catch (err) {
      const t = await this.toast.create({
        message: err instanceof Error ? err.message : 'Save failed',
        duration: 3000,
        color: 'danger',
      });
      await t.present();
    } finally {
      this.busy.set(false);
    }
  }

  async archive() {
    const p = this.product();
    if (!p) return;
    const updated = await this.catalog.adminArchiveProduct(p.id);
    this.product.set(updated);
    this.form.status = 'archived';
  }

  async addVariant() {
    const p = this.product();
    if (!p) return;
    try {
      await this.catalog.adminUpsertVariant({
        productId: p.id,
        sku: this.newVariant.sku,
        optionLabel: this.newVariant.optionLabel,
        priceCents: Math.round((Number(this.newVariant.pricePeso) || 0) * 100),
      });
      // refresh product
      this.product.set(await this.catalog.adminGetProduct(p.id));
      this.newVariant = { optionLabel: '', sku: '', pricePeso: 0 };
    } catch (err) {
      const t = await this.toast.create({
        message: err instanceof Error ? err.message : 'Add variant failed',
        duration: 3000,
        color: 'danger',
      });
      await t.present();
    }
  }

  async deleteVariant(id: string) {
    await this.catalog.adminDeleteVariant(id);
    const p = this.product();
    if (p) this.product.set(await this.catalog.adminGetProduct(p.id));
  }

  async removeImage(id: string) {
    await this.catalog.adminDetachProductImage(id);
    const p = this.product();
    if (p) this.product.set(await this.catalog.adminGetProduct(p.id));
  }

  async onImagePicked(ev: Event) {
    const p = this.product();
    if (!p) return;
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      const t = await this.toast.create({ message: 'Image too large (max 5MB)', duration: 2500, color: 'danger' });
      await t.present();
      input.value = '';
      return;
    }
    this.uploadingImage.set(true);
    try {
      const base64 = await fileToBase64(file);
      await this.catalog.adminUploadProductImage({
        productId: p.id,
        fileName: file.name,
        mimeType: file.type,
        base64Data: base64,
        altText: this.form.name || file.name,
      });
      // Reload the product so the new image appears in the grid.
      this.product.set(await this.catalog.adminGetProduct(p.id));
      input.value = '';
    } catch (err) {
      const t = await this.toast.create({
        message: err instanceof Error ? err.message : 'Upload failed',
        duration: 3000,
        color: 'danger',
      });
      await t.present();
    } finally {
      this.uploadingImage.set(false);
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
