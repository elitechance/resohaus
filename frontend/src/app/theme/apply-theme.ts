export interface ThemeColors {
  primary: string;
  bg: string;
  surface: string;
  ink: string;
}

/**
 * Apply theme colors at the document root. Called on bootstrap (after
 * settings load) and after admin save. Sets both our `--lokal-*` tokens
 * and the matching `--ion-*` aliases so primitives + custom CSS stay in
 * sync.
 */
export function applyTheme(c: ThemeColors): void {
  const root = document.documentElement;
  // Project tokens (referenced by component-level CSS).
  root.style.setProperty('--lokal-primary', c.primary);
  root.style.setProperty('--lokal-bg', c.bg);
  root.style.setProperty('--lokal-surface', c.surface);
  root.style.setProperty('--lokal-ink', c.ink);
  // Ionic aliases (so default ion-* primitives respect our colours).
  root.style.setProperty('--ion-color-primary', c.primary);
  root.style.setProperty('--ion-background-color', c.bg);
  root.style.setProperty('--ion-card-background', c.surface);
  root.style.setProperty('--ion-text-color', c.ink);
}
