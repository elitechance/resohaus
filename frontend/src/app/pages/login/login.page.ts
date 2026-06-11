import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import {
  IonContent,
  IonInput,
  IonButton,
  IonItem,
  IonText,
  IonNote,
} from '@ionic/angular/standalone';
import { AuthService } from '../../services/auth.service';
import { PageHeaderComponent } from '../../shell/page-header.component';

@Component({
  selector: 'resohaus-login-page',
  standalone: true,
  imports: [
    FormsModule,
    PageHeaderComponent,
    IonContent,
    IonInput,
    IonButton,
    IonItem,
    IonText,
    IonNote,
  ],
  template: `
    <resohaus-page-header />
    <ion-content class="ion-padding">
      <ion-text>
        <h1 class="page-title">Sign in to Resohaus</h1>
      </ion-text>

      <form (ngSubmit)="submit()" #f="ngForm">
        <ion-item>
          <ion-input
            label="Email"
            labelPlacement="stacked"
            type="email"
            name="email"
            [(ngModel)]="email"
            required
            autocomplete="email"
          ></ion-input>
        </ion-item>
        <ion-item>
          <ion-input
            label="Password"
            labelPlacement="stacked"
            type="password"
            name="password"
            [(ngModel)]="password"
            required
            autocomplete="current-password"
          ></ion-input>
        </ion-item>

        @if (error()) {
          <ion-note color="danger" class="ion-padding-vertical">{{ error() }}</ion-note>
        }

        <ion-button
          expand="block"
          type="submit"
          class="ion-margin-top"
          [disabled]="busy() || !f.valid"
        >
          {{ busy() ? 'Signing in…' : 'Sign in' }}
        </ion-button>
      </form>
    </ion-content>
  `,
})
export class LoginPage {
  private auth = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  email = '';
  password = '';
  busy = signal(false);
  error = signal<string | null>(null);

  async submit(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set(null);
    try {
      const user = await this.auth.login(this.email, this.password);
      const redirect = this.route.snapshot.queryParamMap.get('redirect');
      const fallback =
        user.roles.includes('OWNER') || user.roles.includes('STAFF') ? '/admin' : '/';
      await this.router.navigateByUrl(redirect ?? fallback);
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      this.busy.set(false);
    }
  }
}
