import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  IonContent,
  IonButton,
  IonIcon,
  IonList,
  IonItem,
  IonLabel,
  IonText,
  IonCard,
  IonCardHeader,
  IonCardTitle,
  IonCardContent,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { personOutline } from 'ionicons/icons';
import { AuthService } from '../../../services/auth.service';
import { PageHeaderComponent } from '../../../shell/page-header.component';

@Component({
  selector: 'resohaus-admin-dashboard-page',
  standalone: true,
  imports: [
    RouterLink,
    PageHeaderComponent,
    IonContent,
    IonButton,
    IonIcon,
    IonList,
    IonItem,
    IonLabel,
    IonText,
    IonCard,
    IonCardHeader,
    IonCardTitle,
    IonCardContent,
  ],
  template: `
    <resohaus-page-header>
      <ion-button toolbar-end routerLink="/account" fill="clear" aria-label="Account" [style.display]="isSignedInAdmin() ? '' : 'none'">
        <ion-icon name="person-outline" slot="icon-only" />
      </ion-button>
      <ion-button toolbar-end [routerLink]="['/login']" [queryParams]="{ redirect: '/admin' }" fill="clear" [style.display]="isSignedInAdmin() ? 'none' : ''">
        Sign in
      </ion-button>
    </resohaus-page-header>
    <ion-content class="ion-padding">
      <ion-text>
        <h1 class="page-title">Admin dashboard</h1>
        @if (auth.currentUser(); as u) {
          <p><small>Signed in as {{ u.email }} ({{ u.roles.join(', ') }})</small></p>
        }
      </ion-text>

      @if (!isSignedInAdmin()) {
        <ion-card class="signin-card">
          <ion-card-header>
            <ion-card-title>Sign in to manage the shop</ion-card-title>
          </ion-card-header>
          <ion-card-content>
            <p>Your session is over (or you haven't signed in yet). Sign in with an OWNER or STAFF account to access the cards below.</p>
            <ion-button [routerLink]="['/login']" [queryParams]="{ redirect: '/admin' }" expand="block" class="ion-margin-top">
              Sign in
            </ion-button>
          </ion-card-content>
        </ion-card>
      }

      <ion-list>
        <ion-item button [routerLink]="['/admin/products']">
          <ion-label>
            <h2>Products</h2>
            <p>Manage catalog items, variants, images.</p>
          </ion-label>
        </ion-item>
        <ion-item button [routerLink]="['/admin/categories']">
          <ion-label>
            <h2>Categories</h2>
            <p>Add and edit product categories.</p>
          </ion-label>
        </ion-item>
        <ion-item button [routerLink]="['/admin/orders']">
          <ion-label>
            <h2>Orders</h2>
            <p>List, ship, refund customer orders.</p>
          </ion-label>
        </ion-item>
        <ion-item button [routerLink]="['/admin/discount-codes']">
          <ion-label>
            <h2>Discount codes</h2>
            <p>Create and manage promo codes.</p>
          </ion-label>
        </ion-item>
        <ion-item button [routerLink]="['/admin/shipping-methods']">
          <ion-label>
            <h2>Shipping methods</h2>
            <p>Configure rates and conditions.</p>
          </ion-label>
        </ion-item>
        <ion-item button [routerLink]="['/admin/shop-settings']">
          <ion-label>
            <h2>Shop settings</h2>
            <p>Tax, theme, support email, address.</p>
          </ion-label>
        </ion-item>
      </ion-list>

      @if (isSignedInAdmin()) {
        <ion-button expand="block" fill="outline" routerLink="/" class="ion-margin-top">
          Storefront
        </ion-button>
        <ion-button expand="block" color="medium" (click)="signOut()" class="ion-margin-top">
          Sign out
        </ion-button>
      }
    </ion-content>
  `,
  styles: [`
    .signin-card { margin-bottom: 24px; }
  `],
})
export class DashboardPage {
  protected auth = inject(AuthService);
  private router = inject(Router);

  constructor() {
    addIcons({ 'person-outline': personOutline });
  }

  // True only when the cached user has OWNER or STAFF role. CUSTOMER-role
  // sessions count as "not signed in admin" — they get the same Sign-in CTA.
  protected readonly isSignedInAdmin = computed(() => {
    const u = this.auth.currentUser();
    return !!u && (u.roles.includes('OWNER') || u.roles.includes('STAFF'));
  });

  async signOut(): Promise<void> {
    await this.auth.logout();
    // Stay on /admin so the dashboard redraws with the Sign-in CTA — no
    // redirect to /login. The user can sign in again from here whenever.
    await this.router.navigateByUrl('/admin');
  }
}
