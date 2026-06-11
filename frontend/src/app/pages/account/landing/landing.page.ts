import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  IonContent, IonButton, IonBackButton,
  IonList, IonItem, IonLabel, IonText,
} from '@ionic/angular/standalone';
import { AuthService } from '../../../services/auth.service';
import { PageHeaderComponent } from '../../../shell/page-header.component';

@Component({
  selector: 'resohaus-account-landing-page',
  standalone: true,
  imports: [
    RouterLink,
    PageHeaderComponent,
    IonContent, IonButton, IonBackButton,
    IonList, IonItem, IonLabel, IonText,
  ],
  template: `
    <resohaus-page-header>
      <ion-back-button toolbar-start defaultHref="/" [style.display]="isAdmin() ? 'none' : ''" />
    </resohaus-page-header>
    <ion-content class="ion-padding">
      <ion-text>
        <h1 class="page-title">Welcome{{ name() ? ', ' + name() : '' }}</h1>
      </ion-text>
      <ion-list>
        <ion-item button [routerLink]="['/account/orders']">
          <ion-label><h2>Orders</h2><p>View past orders</p></ion-label>
        </ion-item>
        <ion-item button [routerLink]="['/account/addresses']">
          <ion-label><h2>Addresses</h2><p>Saved shipping + billing addresses</p></ion-label>
        </ion-item>
      </ion-list>
      @if (isAdmin()) {
        <div class="nav-row">
          <ion-button expand="block" fill="outline" routerLink="/">
            Storefront
          </ion-button>
          <ion-button expand="block" fill="outline" routerLink="/admin">
            Admin
          </ion-button>
        </div>
      }
      <ion-button expand="block" color="medium" (click)="signOut()" class="ion-margin-top">
        Sign out
      </ion-button>
    </ion-content>
  `,
  styles: [`
    .nav-row {
      display: flex;
      gap: var(--lokal-gap-md, 16px);
      margin-top: 16px;
    }
    .nav-row ion-button {
      flex: 1;
      margin: 0;
    }
  `],
})
export class AccountLandingPage {
  private auth = inject(AuthService);
  private router = inject(Router);

  protected readonly isAdmin = computed(() => {
    const u = this.auth.currentUser();
    return !!u && (u.roles.includes('OWNER') || u.roles.includes('STAFF'));
  });

  name() {
    const u = this.auth.currentUser();
    return u?.displayName ?? u?.email ?? '';
  }

  async signOut() {
    await this.auth.logout();
    await this.router.navigateByUrl('/');
  }
}
