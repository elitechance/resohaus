import { Component, computed, input, output } from '@angular/core';
import {
  IonCard,
  IonCardHeader,
  IonCardTitle,
  IonCardSubtitle,
  IonCardContent,
  IonBadge,
} from '@ionic/angular/standalone';
import { PriceComponent } from './price.component';
import { CardImageCarouselComponent, CarouselImage } from './card-image-carousel.component';

export interface ProductCardData {
  id: string;
  slug: string;
  name: string;
  tagline?: string | null;
  status: 'draft' | 'active' | 'archived';
  basePriceCents: number;
  currency: string;
  images: { url?: string | null; altText?: string | null }[];
}

@Component({
  selector: 'resohaus-product-card',
  standalone: true,
  imports: [
    IonCard,
    IonCardHeader,
    IonCardTitle,
    IonCardSubtitle,
    IonCardContent,
    IonBadge,
    PriceComponent,
    CardImageCarouselComponent,
  ],
  template: `
    <ion-card button (click)="open.emit(product().slug)">
      @if (carouselImages().length > 0) {
        <resohaus-card-image-carousel [images]="carouselImages()" />
      }
      <ion-card-header>
        <ion-card-title>{{ product().name }}</ion-card-title>
        @if (product().tagline) {
          <ion-card-subtitle>{{ product().tagline }}</ion-card-subtitle>
        }
      </ion-card-header>
      <ion-card-content>
        <resohaus-price [cents]="product().basePriceCents" [currency]="product().currency" />
        @if (product().status !== 'active') {
          <ion-badge color="medium" class="ion-margin-start">{{ product().status }}</ion-badge>
        }
      </ion-card-content>
    </ion-card>
  `,
  styles: [`
    :host ion-card {
      margin: 0;
      box-shadow: none;
      border: 1px solid var(--lokal-border, #d9d8d2);
      border-radius: var(--lokal-radius, 4px);
      background: var(--lokal-bg, #ffffff);
      transition: border-color 120ms ease;
      overflow: hidden;
    }
    :host ion-card:hover { border-color: var(--lokal-ink, #6c6c6a); }
    ion-card-header { padding: 12px 12px 4px; }
    ion-card-title {
      font-size: 0.95rem;
      font-weight: 500;
      letter-spacing: 0;
      line-height: 1.3;
      text-transform: none;
      color: var(--lokal-ink, #6c6c6a);
    }
    ion-card-subtitle {
      font-size: 0.75rem;
      color: var(--lokal-ink-muted, #9a9a98);
    }
    ion-card-content {
      padding: 0 12px 14px;
      font-size: 0.9rem;
      color: var(--lokal-ink, #6c6c6a);
    }
    resohaus-price { font-weight: 600; font-variant-numeric: tabular-nums; }
  `],
})
export class ProductCardComponent {
  product = input.required<ProductCardData>();
  open = output<string>();

  // Map ProductCardData.images (with optional fields) to the carousel's stricter
  // shape, dropping any image that has no usable URL.
  carouselImages = computed<CarouselImage[]>(() =>
    this.product()
      .images
      .filter((img) => !!img.url)
      .map((img) => ({ url: img.url ?? null, altText: img.altText ?? null })),
  );
}
