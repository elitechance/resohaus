import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonText } from '@ionic/angular/standalone';
import { CatalogService, Category } from '../../../services/catalog.service';
import { PolishService } from '../../../services/polish.service';

interface CategoryCard {
  category: Category;
  imageUrl: string | null;
}

@Component({
  selector: 'resohaus-storefront-landing-page',
  standalone: true,
  imports: [RouterLink, IonText],
  template: `
    <section class="hero">
      <img [src]="heroImageUrl()" [alt]="heroTitle()" loading="eager" />
      <div class="hero-overlay">
        <h1>{{ heroTitle() }}</h1>
        @if (heroTagline()) { <p>{{ heroTagline() }}</p> }
      </div>
    </section>
    <div class="page ion-padding">
      @if (loading()) {
        <ion-text>Loading…</ion-text>
      } @else if (cards().length === 0) {
        <ion-text>
          <h3>No categories yet.</h3>
          <p>Add one in /admin/categories to start populating the storefront.</p>
        </ion-text>
      } @else {
        <div class="section-head">
          <h2 class="section-title">Shop by category</h2>
          <a class="shop-all" routerLink="/products">Shop all →</a>
        </div>
        <div class="cat-grid">
          @for (c of cards(); track c.category.id) {
            <a class="cat-card" [routerLink]="['/category', c.category.slug]">
              <div class="cat-img">
                @if (c.imageUrl) {
                  <img [src]="c.imageUrl" [alt]="c.category.name" />
                } @else {
                  <span class="cat-img-empty" aria-hidden="true">{{ c.category.name }}</span>
                }
              </div>
              <div class="cat-meta">
                <h3>{{ c.category.name }}</h3>
                <span class="cat-cta">Shop {{ c.category.name }} →</span>
              </div>
            </a>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .hero {
      position: relative;
      width: 100%;
      height: clamp(280px, 45vw, 520px);
      overflow: hidden;
      background: var(--lokal-surface, #ffffff);
    }
    .hero img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .hero-overlay {
      position: absolute; inset: 0;
      display: flex; flex-direction: column;
      align-items: center; justify-content: center;
      text-align: center; color: #ffffff;
      background: rgba(0, 0, 0, 0.25);
      padding: 24px;
    }
    .hero-overlay h1 {
      font-size: clamp(2rem, 6vw, 4rem);
      letter-spacing: var(--lokal-tracking-wide, 0.08em);
      text-transform: uppercase;
      font-weight: 600;
      margin: 0;
    }
    .hero-overlay p {
      font-size: clamp(0.9rem, 1.6vw, 1.1rem);
      letter-spacing: 0.04em;
      margin: 8px 0 0;
      opacity: 0.95;
    }
    .section-head {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 16px;
      margin: 24px 0 16px;
      flex-wrap: wrap;
    }
    .section-title {
      font-size: 1.1rem;
      letter-spacing: var(--lokal-tracking-wide, 0.08em);
      text-transform: uppercase;
      font-weight: 600;
      margin: 0;
      color: var(--lokal-ink, #6c6c6a);
    }
    .shop-all {
      font-size: 0.85rem;
      text-transform: uppercase;
      letter-spacing: var(--lokal-tracking-wide, 0.08em);
      color: var(--lokal-ink, #6c6c6a);
      text-decoration: none;
      padding: 6px 12px;
      border: 1px solid var(--lokal-border, #d9d8d2);
      border-radius: var(--lokal-radius, 4px);
      transition: background 0.15s ease;
    }
    .shop-all:hover {
      background: var(--lokal-border, #d9d8d2);
    }
    /* Flex (not grid) so the last row's items stretch to fill the row instead
       of leaving empty trailing columns when the item count doesn't divide
       evenly into the auto-computed column count. Basis 200px keeps small-card
       packing dense; cards grow uniformly within the row they end up on. */
    .cat-grid {
      display: flex;
      flex-wrap: wrap;
      gap: var(--lokal-gap-md, 16px);
    }
    .cat-card {
      flex: 1 1 200px;
      display: flex;
      flex-direction: column;
      text-decoration: none;
      color: inherit;
      border: 1px solid var(--lokal-border, #d9d8d2);
      border-radius: var(--lokal-radius, 4px);
      overflow: hidden;
      background: var(--lokal-surface, #ffffff);
      transition: transform 0.15s ease;
    }
    .cat-card:hover { transform: translateY(-2px); }
    .cat-img {
      position: relative;
      aspect-ratio: 4 / 3;
      background: var(--lokal-bg, #ffffff);
      overflow: hidden;
    }
    .cat-img img {
      width: 100%; height: 100%;
      object-fit: cover; display: block;
    }
    .cat-img-empty {
      position: absolute; inset: 0;
      display: flex; align-items: center; justify-content: center;
      text-transform: uppercase;
      letter-spacing: var(--lokal-tracking-wide, 0.08em);
      color: var(--lokal-ink-muted, #9a9a98);
      font-size: 1.5rem;
      font-weight: 500;
      background: linear-gradient(135deg, #f3f2ee 0%, #e8e6df 100%);
    }
    .cat-meta {
      padding: 14px 16px 16px;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .cat-meta h3 {
      font-size: 1.05rem;
      margin: 0;
      letter-spacing: 0.02em;
      color: var(--lokal-ink, #6c6c6a);
    }
    .cat-cta {
      font-size: 0.8rem;
      text-transform: uppercase;
      letter-spacing: var(--lokal-tracking-wide, 0.08em);
      color: var(--lokal-ink-muted, #9a9a98);
    }
  `],
})
export class StorefrontLandingPage implements OnInit {
  private catalog = inject(CatalogService);
  private polish = inject(PolishService);

  cards = signal<CategoryCard[]>([]);
  loading = signal(true);

  private static readonly HERO_FALLBACK_IMAGE = 'https://picsum.photos/seed/resohaus-hero/1600/720';
  private static readonly HERO_FALLBACK_TITLE = 'Resohaus';
  private static readonly HERO_FALLBACK_TAGLINE = 'Goods, made considered.';
  heroImageUrl = signal(StorefrontLandingPage.HERO_FALLBACK_IMAGE);
  heroTitle = signal(StorefrontLandingPage.HERO_FALLBACK_TITLE);
  heroTagline = signal<string | null>(StorefrontLandingPage.HERO_FALLBACK_TAGLINE);

  async ngOnInit() {
    this.polish.getSettings().then((s) => {
      if (s.heroImageUrl) this.heroImageUrl.set(s.heroImageUrl);
      if (s.heroTitle) this.heroTitle.set(s.heroTitle);
      if (s.heroTagline !== null) this.heroTagline.set(s.heroTagline || null);
    }).catch(() => {});

    try {
      const cats = await this.catalog.listCategories();
      const ordered = [...cats].sort((a, b) => a.sortOrder - b.sortOrder);
      // Resolve the cover image: explicit category.imageUrl wins; else fall
      // back to the first product image we can find for that category.
      const cards = await Promise.all(
        ordered.map(async (c): Promise<CategoryCard> => {
          if (c.imageUrl) return { category: c, imageUrl: c.imageUrl };
          try {
            const products = await this.catalog.listProducts({ categoryId: c.id, status: 'active' });
            const cover = products.find((p) => p.images && p.images.length > 0);
            return { category: c, imageUrl: cover?.images?.[0]?.url ?? null };
          } catch {
            return { category: c, imageUrl: null };
          }
        }),
      );
      this.cards.set(cards);
    } finally {
      this.loading.set(false);
    }
  }
}
