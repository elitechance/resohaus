import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import {
  IonHeader,
  IonToolbar,
  IonTitle,
  IonButtons,
  IonButton,
  IonIcon,
  IonBadge,
  IonContent,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  cartOutline,
  personOutline,
  logoInstagram,
  logoTiktok,
  mailOutline,
} from 'ionicons/icons';
import { CartService } from '../services/cart.service';
import { PolishService, ShopSettings } from '../services/polish.service';

@Component({
  selector: 'resohaus-storefront-shell',
  standalone: true,
  imports: [
    RouterLink,
    RouterOutlet,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonIcon,
    IonBadge,
    IonContent,
  ],
  template: `
    <ion-header>
      <ion-toolbar>
        @if (logoUrl()) {
          <a routerLink="/" class="logo-link">
            <img [src]="logoUrl()" alt="Resohaus" class="logo-img" />
          </a>
        } @else {
          <ion-title routerLink="/" class="logo">RESOHAUS</ion-title>
        }
        <ion-buttons slot="end">
          <ion-button routerLink="/account" aria-label="Account">
            <ion-icon name="person-outline" slot="icon-only" />
          </ion-button>
          <ion-button routerLink="/cart" class="cart-link" aria-label="Cart">
            <ion-icon name="cart-outline" slot="icon-only" />
            @if (lineCount() > 0) {
              <ion-badge color="primary">{{ lineCount() }}</ion-badge>
            }
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      <router-outlet />
      <footer class="site-footer">
        <div class="footer-inner">
          @if (settings()?.supportEmail) {
            <a class="contact" [href]="'mailto:' + settings()!.supportEmail">
              <ion-icon name="mail-outline" />
              <span>{{ settings()!.supportEmail }}</span>
            </a>
          }
          <div class="socials">
            @if (settings()?.socialInstagram) {
              <a [href]="settings()!.socialInstagram" target="_blank" rel="noopener" aria-label="Instagram">
                <ion-icon name="logo-instagram" />
              </a>
            }
            @if (settings()?.socialTiktok) {
              <a [href]="settings()!.socialTiktok" target="_blank" rel="noopener" aria-label="TikTok">
                <ion-icon name="logo-tiktok" />
              </a>
            }
            @if (settings()?.socialX) {
              <a [href]="settings()!.socialX" target="_blank" rel="noopener" aria-label="X">
                <span class="x-mark">𝕏</span>
              </a>
            }
          </div>
          <small class="copyright">© Resohaus</small>
        </div>
      </footer>
    </ion-content>
  `,
  styles: [`
    ion-toolbar {
      --background: var(--lokal-bg, #ffffff);
      --color: var(--lokal-ink, #6c6c6a);
      --border-color: var(--lokal-border, #d9d8d2);
      --border-width: 0 0 1px 0;
      --border-style: solid;
      --min-height: 64px;
    }
    /* Centered wordmark — anchor absolutely so end-slot buttons don't push it. */
    .logo {
      position: absolute;
      left: 50%;
      top: 50%;
      transform: translate(-50%, -50%);
      text-transform: uppercase;
      letter-spacing: var(--lokal-tracking-wide, 0.08em);
      font-weight: 600;
      font-size: 1.05rem;
      cursor: pointer;
      pointer-events: auto;
    }
    .logo-link {
      position: absolute;
      left: 50%;
      top: 50%;
      transform: translate(-50%, -50%);
      display: inline-flex;
      align-items: center;
    }
    .logo-img { height: 28px; width: auto; }
    .cart-link { position: relative; }
    .cart-link ion-badge {
      position: absolute;
      top: 0px;
      right: 0px;
      --padding-start: 4px;
      --padding-end: 4px;
      font-size: 0.6rem;
      min-width: 16px;
      height: 16px;
      line-height: 16px;
    }
    .site-footer {
      border-top: 1px solid var(--lokal-border, #d9d8d2);
      padding: 32px 16px;
      margin-top: 48px;
      background: var(--lokal-bg, #ffffff);
    }
    .footer-inner {
      max-width: 960px;
      margin: 0 auto;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      color: var(--lokal-ink-muted, #9a9a98);
      font-size: 0.85rem;
    }
    .footer-inner a {
      color: var(--lokal-ink, #6c6c6a);
      text-decoration: none;
    }
    .footer-inner a:hover { color: var(--lokal-ink-muted, #9a9a98); }
    .contact { display: inline-flex; align-items: center; gap: 8px; }
    .contact ion-icon { font-size: 1.1rem; }
    .socials { display: inline-flex; gap: 16px; }
    .socials ion-icon, .socials .x-mark {
      font-size: 1.4rem;
      line-height: 1;
    }
    .x-mark { font-size: 1.2rem; font-weight: 600; }
    .copyright {
      letter-spacing: 0.04em;
      text-transform: uppercase;
      font-size: 0.7rem;
    }
    @media (max-width: 600px) {
      .footer-inner {
        flex-direction: column;
        align-items: flex-start;
      }
    }
  `],
})
export class StorefrontShellComponent implements OnInit {
  private cartSvc = inject(CartService);
  private polish = inject(PolishService);

  readonly logoUrl = input<string | null>(null);
  readonly lineCount = computed(() => this.cartSvc.lineCount());
  readonly settings = signal<ShopSettings | null>(null);

  constructor() {
    addIcons({
      'cart-outline': cartOutline,
      'person-outline': personOutline,
      'logo-instagram': logoInstagram,
      'logo-tiktok': logoTiktok,
      'mail-outline': mailOutline,
    });
  }

  async ngOnInit() {
    await this.cartSvc.refresh();
    try {
      this.settings.set(await this.polish.getSettings());
    } catch {
      /* settings optional — footer just renders less */
    }
  }
}
