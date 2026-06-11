import { Component, computed, inject, signal, OnInit } from '@angular/core';
import { Router, ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import {
  IonGrid,
  IonRow,
  IonCol,
  IonChip,
  IonLabel,
  IonSearchbar,
  IonText,
  IonButton,
} from '@ionic/angular/standalone';
import { ProductCardComponent } from '@resohaus/ui';
import { CatalogService, Product, Category } from '../../../services/catalog.service';

@Component({
  selector: 'resohaus-products-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    IonGrid,
    IonRow,
    IonCol,
    IonChip,
    IonLabel,
    IonSearchbar,
    IonText,
    IonButton,
    ProductCardComponent,
  ],
  template: `
    <div class="page ion-padding">
      <nav class="crumb">
        <a routerLink="/" class="crumb-link">← All categories</a>
      </nav>

      <h1 class="cat-title">
        @if (currentCategory(); as c) {
          {{ c.name }}
        } @else {
          Shop all
        }
      </h1>

      <ion-searchbar
        [(ngModel)]="searchQuery"
        (ionInput)="onSearch()"
        debounce="300"
        placeholder="Search products"
      ></ion-searchbar>

      <div class="chips">
        @for (cat of categories(); track cat.id) {
          <ion-chip
            [color]="selectedCategory() === cat.id ? 'primary' : 'medium'"
            (click)="filterByCategory(cat)"
          >
            <ion-label>{{ cat.name }}</ion-label>
          </ion-chip>
        }
      </div>

      @if (loading()) {
        <ion-text>Loading…</ion-text>
      } @else if (products().length === 0) {
        <ion-text>No products yet.</ion-text>
      } @else {
        <ion-grid>
          <ion-row>
            @for (p of pagedProducts(); track p.id) {
              <ion-col size="6" sizeSm="4" sizeMd="3" sizeXl="2">
                <resohaus-product-card [product]="p" (open)="goTo($event)" />
              </ion-col>
            }
          </ion-row>
        </ion-grid>

        @if (totalPages() > 1) {
          <div class="pager">
            <ion-button fill="clear" size="small" [disabled]="page() === 0" (click)="prevPage()">
              ← Prev
            </ion-button>
            <span class="page-indicator">
              Page {{ page() + 1 }} of {{ totalPages() }}
            </span>
            <ion-button fill="clear" size="small" [disabled]="page() >= totalPages() - 1" (click)="nextPage()">
              Next →
            </ion-button>
          </div>
        }
      }
    </div>
  `,
  styles: [`
    .crumb {
      display: flex;
      align-items: center;
      gap: 8px;
      padding-top: 8px;
      padding-bottom: 12px;
      font-size: 0.85rem;
      color: var(--lokal-ink-muted, #9a9a98);
    }
    .crumb-link {
      color: var(--lokal-ink, #6c6c6a);
      text-decoration: none;
    }
    .crumb-link:hover { color: var(--lokal-ink-muted, #9a9a98); }
    .cat-title {
      font-size: 1.75rem;
      font-weight: 500;
      letter-spacing: 0.02em;
      margin: 4px 0 16px;
      color: var(--lokal-ink, #6c6c6a);
    }
    .chips {
      display: flex; flex-wrap: wrap; gap: var(--lokal-gap-xs, 4px);
      padding: 12px 0;
      border-bottom: 1px solid var(--lokal-border, #d9d8d2);
      margin-bottom: var(--lokal-gap-md, 16px);
    }
    .chips ion-chip {
      --background: transparent;
      --color: var(--lokal-ink, #6c6c6a);
      --border-radius: 0;
      border: 1px solid var(--lokal-border, #d9d8d2) !important;
      border-radius: 0 !important;
      height: 32px;
      min-height: 32px;
      font-size: 0.75rem;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      box-shadow: none;
    }
    .chips ion-chip[color="primary"] {
      --background: var(--lokal-primary, #6c6c6a);
      --color: var(--lokal-primary-contrast, #ffffff);
      border-color: var(--lokal-primary, #6c6c6a) !important;
    }
    ion-searchbar { --background: var(--lokal-bg, #ffffff); padding: 0; }
    .pager {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-top: 16px;
      border-top: 1px solid var(--lokal-border, #d9d8d2);
      margin-top: 8px;
    }
    .page-indicator {
      font-size: 0.85rem;
      color: var(--lokal-ink-muted, #9a9a98);
    }
  `],
})
export class ProductsPage implements OnInit {
  private catalog = inject(CatalogService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  private static readonly PAGE_SIZE = 10;

  products = signal<Product[]>([]);
  categories = signal<Category[]>([]);
  loading = signal(true);
  selectedCategory = signal<string | null>(null);
  currentCategory = signal<Category | null>(null);
  searchQuery = '';
  page = signal(0);

  totalPages = computed(() =>
    Math.max(1, Math.ceil(this.products().length / ProductsPage.PAGE_SIZE)),
  );
  pagedProducts = computed(() => {
    const start = this.page() * ProductsPage.PAGE_SIZE;
    return this.products().slice(start, start + ProductsPage.PAGE_SIZE);
  });

  async ngOnInit() {
    this.categories.set(await this.catalog.listCategories());
    this.route.paramMap.subscribe(async (params) => {
      const slug = params.get('slug');
      const cat = slug ? this.categories().find((c) => c.slug === slug) ?? null : null;
      this.currentCategory.set(cat);
      this.selectedCategory.set(cat?.id ?? null);
      await this.refresh();
    });
  }

  async refresh() {
    this.loading.set(true);
    try {
      this.products.set(
        await this.catalog.listProducts({
          categoryId: this.selectedCategory() ?? undefined,
          status: 'active',
        }),
      );
      this.page.set(0);
    } finally {
      this.loading.set(false);
    }
  }

  async filterByCategory(cat: Category) {
    await this.router.navigate(['/category', cat.slug]);
  }

  async onSearch() {
    if (!this.searchQuery.trim()) {
      await this.refresh();
      return;
    }
    this.loading.set(true);
    try {
      this.products.set(await this.catalog.searchProducts(this.searchQuery));
      this.page.set(0);
    } finally {
      this.loading.set(false);
    }
  }

  prevPage() { if (this.page() > 0) this.page.set(this.page() - 1); }
  nextPage() { if (this.page() < this.totalPages() - 1) this.page.set(this.page() + 1); }

  goTo(slug: string) {
    this.router.navigateByUrl(`/products/${slug}`);
  }
}
