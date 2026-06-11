import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonHeader, IonToolbar, IonTitle, IonButtons } from '@ionic/angular/standalone';

/**
 * Shared toolbar for non-storefront pages (admin, account, login). Renders the
 * RESOHAUS wordmark dead-center and projects content marked `toolbar-start` or
 * `toolbar-end` into the matching ion-buttons slot. We deliberately do NOT use
 * `slot="start"` / `slot="end"` on the projected children: those attributes get
 * resolved by the browser against ion-buttons's shadow DOM (which has no such
 * named slots), so the children would render with `hidden=""` and disappear.
 *
 * Consumer pattern:
 *   <resohaus-page-header>
 *     <ion-button toolbar-end routerLink="/">Storefront</ion-button>
 *   </resohaus-page-header>
 *
 * Conditional toolbar buttons must use `[style.display]`, NOT `@if` or
 * `[hidden]`. Two gotchas:
 *   1. Angular's content-projection selectors only see direct children of the
 *      host element; children inside an embedded view created by `@if` are
 *      never projected.
 *   2. Ionic's `<ion-button>` shadow CSS sets `display:` on the host, which
 *      overrides the user-agent stylesheet's `[hidden] { display: none }` —
 *      so `[hidden]` adds the attribute but the button stays visible.
 *
 * Use page-side `<h1 class="page-title">…</h1>` for the page-specific title; the
 * toolbar deliberately doesn't carry text content beyond the wordmark.
 */
@Component({
  selector: 'resohaus-page-header',
  standalone: true,
  imports: [RouterLink, IonHeader, IonToolbar, IonTitle, IonButtons],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ng-content select="[toolbar-start]" />
        </ion-buttons>
        <ion-title routerLink="/" class="logo">RESOHAUS</ion-title>
        <ion-buttons slot="end">
          <ng-content select="[toolbar-end]" />
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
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
      width: auto;
      pointer-events: auto;
    }
  `],
})
export class PageHeaderComponent {}
