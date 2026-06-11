import { provideZoneChangeDetection } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular/standalone';
import { AppComponent } from './app/app.component';
import { routes } from './app/app.routes';
import { GRAPHQL_API_URL } from './app/services/graphql.tokens';

function getStored(key: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback;
  const v = window.localStorage.getItem(key);
  return (v && v.trim()) || fallback;
}

function getWorkerGraphqlUrl(): string {
  const base = getStored('resohaus_worker_url', 'http://127.0.0.1:7720');
  return `${base.replace(/\/$/, '')}/graphql`;
}

bootstrapApplication(AppComponent, {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes),
    provideIonicAngular({ mode: 'md' }),
    { provide: GRAPHQL_API_URL, useValue: getWorkerGraphqlUrl() },
  ],
});
