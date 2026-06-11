import { Component, computed, input, signal } from '@angular/core';

export interface CarouselImage {
  url: string | null;
  altText: string | null;
}

@Component({
  selector: 'resohaus-card-image-carousel',
  standalone: true,
  template: `
    @if (images().length === 0) {
      <div class="empty"></div>
    } @else {
      <div
        class="carousel"
        (touchstart)="onTouchStart($event)"
        (touchend)="onTouchEnd($event)"
      >
        <img [src]="current().url" [alt]="current().altText || ''" />

        @if (images().length > 1) {
          @if (index() > 0) {
            <button
              type="button"
              class="arrow prev"
              aria-label="Previous image"
              (click)="$event.stopPropagation(); prev()"
            >‹</button>
          }
          @if (index() < images().length - 1) {
            <button
              type="button"
              class="arrow next"
              aria-label="Next image"
              (click)="$event.stopPropagation(); next()"
            >›</button>
          }

          <div class="dots">
            @for (img of images(); track $index) {
              <button
                type="button"
                class="dot"
                [class.active]="$index === index()"
                [attr.aria-label]="'Image ' + ($index + 1)"
                (click)="$event.stopPropagation(); goTo($index)"
              ></button>
            }
          </div>
        }
      </div>
    }
  `,
  styles: [`
    :host { display: block; }
    .empty { width: 100%; aspect-ratio: 4 / 5; background: var(--lokal-surface, #ffffff); }
    .carousel { position: relative; width: 100%; }
    img { width: 100%; aspect-ratio: 4 / 5; object-fit: cover; display: block; }
    .arrow {
      position: absolute;
      top: 50%; transform: translateY(-50%);
      width: 32px; height: 32px;
      background: rgba(255, 255, 255, 0.85);
      border: 1px solid var(--lokal-border, #d9d8d2);
      border-radius: 50%;
      cursor: pointer;
      font-size: 18px;
      line-height: 1;
      color: var(--lokal-ink, #6c6c6a);
      display: flex; align-items: center; justify-content: center;
      opacity: 0;
      transition: opacity 120ms ease;
    }
    .carousel:hover .arrow,
    .arrow:focus-visible { opacity: 1; }
    .arrow.prev { left: 8px; }
    .arrow.next { right: 8px; }
    .dots {
      position: absolute;
      bottom: 6px; left: 0; right: 0;
      display: flex; gap: 6px; justify-content: center;
    }
    .dot {
      width: 6px; height: 6px;
      padding: 0;
      border: 1px solid var(--lokal-border, #d9d8d2);
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.8);
      cursor: pointer;
    }
    .dot.active {
      background: var(--lokal-primary, #6c6c6a);
      border-color: var(--lokal-primary, #6c6c6a);
    }
  `],
})
export class CardImageCarouselComponent {
  readonly images = input.required<CarouselImage[]>();
  readonly index = signal(0);
  readonly current = computed<CarouselImage>(
    () => this.images()[this.index()] ?? { url: null, altText: null },
  );

  private touchStartX = 0;

  prev(): void {
    if (this.index() > 0) this.index.update((i) => i - 1);
  }
  next(): void {
    if (this.index() < this.images().length - 1) this.index.update((i) => i + 1);
  }
  goTo(i: number): void {
    if (i < 0 || i >= this.images().length) return;
    this.index.set(i);
  }

  onTouchStart(ev: TouchEvent): void {
    this.touchStartX = ev.changedTouches[0]?.clientX ?? 0;
  }
  onTouchEnd(ev: TouchEvent): void {
    const endX = ev.changedTouches[0]?.clientX ?? 0;
    const dx = endX - this.touchStartX;
    if (Math.abs(dx) < 30) return;
    if (dx < 0) this.next();
    else this.prev();
  }
}
