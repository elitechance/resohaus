import { Component, computed, inject, signal, OnInit } from '@angular/core';
import { Router } from '@angular/router';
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
  IonBadge,
  IonText,
  IonModal,
  IonInput,
  IonTextarea,
  IonSelect,
  IonSelectOption,
  IonItemDivider,
  IonCheckbox,
  ToastController,
} from '@ionic/angular/standalone';
import { CatalogService, Product, Category } from '../../../services/catalog.service';
import { MoneyPipe } from '@resohaus/ui';
import { PageHeaderComponent } from '../../../shell/page-header.component';

@Component({
  selector: 'resohaus-admin-products-list-page',
  standalone: true,
  imports: [
    FormsModule,
    PageHeaderComponent,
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
    IonBadge,
    IonText,
    IonModal,
    IonInput,
    IonTextarea,
    IonSelect,
    IonSelectOption,
    IonItemDivider,
    IonCheckbox,
    MoneyPipe,
  ],
  template: `
    <resohaus-page-header>
      <ion-back-button toolbar-start defaultHref="/admin" />
      <ion-button toolbar-end (click)="openCreate()">+ New product</ion-button>
    </resohaus-page-header>
    <ion-content class="ion-padding">
      <h1 class="page-title">Admin · Products</h1>
      <div class="filter-row">
        <ion-select
          label="Show"
          labelPlacement="start"
          interface="popover"
          [value]="statusFilter()"
          (ionChange)="onStatusFilterChange($event.detail.value)"
        >
          <ion-select-option value="all">All</ion-select-option>
          <ion-select-option value="active">Active</ion-select-option>
          <ion-select-option value="draft">Draft</ion-select-option>
          <ion-select-option value="archived">Archived</ion-select-option>
        </ion-select>
      </div>

      @if (loading()) {
        <ion-text>Loading…</ion-text>
      } @else if (products().length === 0) {
        <ion-text>
          <h3>No products{{ statusFilter() === 'all' ? '' : ' for filter "' + statusFilter() + '"' }}</h3>
          @if (statusFilter() === 'all') {
            <p>Click "+ New product" to create the first one.</p>
          } @else {
            <p>Switch to "All" to see products in other states.</p>
          }
        </ion-text>
      } @else {
        <ion-list>
          @for (p of pagedProducts(); track p.id) {
            <ion-item button (click)="goToEdit(p.id)" class="product-row">
              @if (firstImageUrl(p); as src) {
                <img [src]="src" [alt]="p.name" class="thumb" slot="start" />
              } @else {
                <span class="thumb thumb-empty" slot="start" aria-hidden="true">—</span>
              }
              <ion-label>
                <h2>{{ p.name }}</h2>
                <p>{{ p.slug }} · {{ p.basePriceCents | money:'USD' }}</p>
              </ion-label>
              <ion-badge slot="end" [color]="p.status === 'active' ? 'success' : 'medium'">
                {{ p.status }}
              </ion-badge>
            </ion-item>
          }
        </ion-list>
        @if (totalPages() > 1) {
          <div class="pager">
            <ion-button fill="clear" size="small" [disabled]="page() === 0" (click)="prevPage()">
              ← Prev
            </ion-button>
            <ion-text class="page-indicator">
              Page {{ page() + 1 }} of {{ totalPages() }} · {{ products().length }} total
            </ion-text>
            <ion-button fill="clear" size="small" [disabled]="page() >= totalPages() - 1" (click)="nextPage()">
              Next →
            </ion-button>
          </div>
        }
      }

      <ion-modal [isOpen]="creating()" (didDismiss)="closeCreate()">
        <ng-template>
          <ion-header>
            <ion-toolbar>
              <ion-title>New product</ion-title>
              <ion-buttons slot="end">
                <ion-button (click)="closeCreate()">Cancel</ion-button>
              </ion-buttons>
            </ion-toolbar>
          </ion-header>
          <ion-content class="ion-padding">
            <ion-list>
              <ion-item>
                <ion-input
                  label="Name"
                  labelPlacement="stacked"
                  [(ngModel)]="form.name"
                  (ionInput)="onNameChange()"
                ></ion-input>
              </ion-item>
              <ion-item>
                <ion-input label="Slug" labelPlacement="stacked" [(ngModel)]="form.slug"></ion-input>
              </ion-item>
              <ion-item>
                <ion-input label="Tagline" labelPlacement="stacked" [(ngModel)]="form.tagline"></ion-input>
              </ion-item>
              <ion-item>
                <ion-textarea label="Description" labelPlacement="stacked" [(ngModel)]="form.description"></ion-textarea>
              </ion-item>
              <ion-item>
                <ion-input
                  label="Base price ($)"
                  labelPlacement="stacked"
                  type="number"
                  [(ngModel)]="form.basePricePeso"
                ></ion-input>
              </ion-item>
              <ion-item>
                <ion-select label="Status" labelPlacement="stacked" [(ngModel)]="form.status">
                  <ion-select-option value="draft">Draft</ion-select-option>
                  <ion-select-option value="active">Active</ion-select-option>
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
            <ion-button expand="block" (click)="submitCreate()" [disabled]="busy() || !form.name || !form.slug">
              {{ busy() ? 'Creating…' : 'Create' }}
            </ion-button>
          </ion-content>
        </ng-template>
      </ion-modal>
    </ion-content>
  `,
  styles: [`
    .filter-row {
      display: flex;
      justify-content: flex-end;
      padding: 0 0 12px;
      border-bottom: 1px solid var(--lokal-border, #d9d8d2);
      margin-bottom: 12px;
    }
    .filter-row ion-select {
      max-width: 220px;
      font-size: 0.85rem;
    }
    .product-row .thumb {
      width: 56px;
      height: 56px;
      object-fit: cover;
      border-radius: var(--lokal-radius, 4px);
      border: 1px solid var(--lokal-border, #d9d8d2);
      background: var(--lokal-surface, #ffffff);
      margin-right: 12px;
    }
    .thumb-empty {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: var(--lokal-ink-muted, #9a9a98);
      font-size: 0.85rem;
    }
    .pager {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-top: 12px;
      border-top: 1px solid var(--lokal-border, #d9d8d2);
      margin-top: 12px;
    }
    .pager .page-indicator {
      font-size: 0.85rem;
      color: var(--lokal-ink-muted, #9a9a98);
    }
  `],
})
export class ProductsListPage implements OnInit {
  private catalog = inject(CatalogService);
  private router = inject(Router);
  private toast = inject(ToastController);

  products = signal<Product[]>([]);
  categories = signal<Category[]>([]);
  loading = signal(true);
  creating = signal(false);
  busy = signal(false);
  statusFilter = signal<'all' | 'draft' | 'active' | 'archived'>('all');
  page = signal(0);
  private static readonly PAGE_SIZE = 10;
  totalPages = computed(() =>
    Math.max(1, Math.ceil(this.products().length / ProductsListPage.PAGE_SIZE)),
  );
  pagedProducts = computed(() => {
    const start = this.page() * ProductsListPage.PAGE_SIZE;
    return this.products().slice(start, start + ProductsListPage.PAGE_SIZE);
  });

  form = {
    name: '',
    slug: '',
    tagline: '',
    description: '',
    basePricePeso: 0,
    status: 'draft' as 'draft' | 'active',
    categoryIds: [] as string[],
    customizationTextEnabled: false,
    customizationPhotoEnabled: false,
  };

  async ngOnInit() {
    await this.refresh();
    this.categories.set(await this.catalog.listCategories());
  }

  async refresh() {
    this.loading.set(true);
    try {
      const filter = this.statusFilter();
      const status = filter === 'all' ? undefined : [filter];
      this.products.set(await this.catalog.adminListProducts({ status }));
      this.page.set(0);
    } finally {
      this.loading.set(false);
    }
  }

  async onStatusFilterChange(value: 'all' | 'draft' | 'active' | 'archived') {
    this.statusFilter.set(value);
    await this.refresh();
  }

  // First image by position, with a fallback to whatever order the resolver
  // returned. Returns null when the product has no images attached.
  firstImageUrl(p: Product): string | null {
    if (!p.images || p.images.length === 0) return null;
    const sorted = [...p.images].sort((a, b) => a.position - b.position);
    return sorted[0].url ?? null;
  }

  prevPage() { if (this.page() > 0) this.page.set(this.page() - 1); }
  nextPage() { if (this.page() < this.totalPages() - 1) this.page.set(this.page() + 1); }

  onNameChange() {
    if (!this.form.slug) {
      this.form.slug = this.form.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
    }
  }

  toggleCategory(id: string, checked: boolean) {
    if (checked) {
      if (!this.form.categoryIds.includes(id)) this.form.categoryIds = [...this.form.categoryIds, id];
    } else {
      this.form.categoryIds = this.form.categoryIds.filter((x) => x !== id);
    }
  }

  openCreate() {
    this.creating.set(true);
  }
  closeCreate() {
    this.creating.set(false);
    this.form = {
      name: '',
      slug: '',
      tagline: '',
      description: '',
      basePricePeso: 0,
      status: 'draft',
      categoryIds: [],
      customizationTextEnabled: false,
      customizationPhotoEnabled: false,
    };
  }

  async submitCreate() {
    this.busy.set(true);
    try {
      const created = await this.catalog.adminCreateProduct({
        slug: this.form.slug,
        name: this.form.name,
        tagline: this.form.tagline || null,
        description: this.form.description || null,
        basePriceCents: Math.round((Number(this.form.basePricePeso) || 0) * 100),
        status: this.form.status,
        categoryIds: this.form.categoryIds,
        customizationTextEnabled: this.form.customizationTextEnabled,
        customizationPhotoEnabled: this.form.customizationPhotoEnabled,
      });
      this.creating.set(false);
      this.router.navigateByUrl(`/admin/products/${created.id}`);
    } catch (err) {
      const t = await this.toast.create({
        message: err instanceof Error ? err.message : 'Create failed',
        duration: 3000,
        color: 'danger',
      });
      await t.present();
    } finally {
      this.busy.set(false);
    }
  }

  goToEdit(id: string) {
    this.router.navigateByUrl(`/admin/products/${id}`);
  }
}
