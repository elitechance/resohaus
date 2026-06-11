import { Component, OnInit, inject } from '@angular/core';
import { IonApp, IonRouterOutlet } from '@ionic/angular/standalone';
import { PolishService } from './services/polish.service';
import { applyTheme } from './theme/apply-theme';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [IonApp, IonRouterOutlet],
  template: `
    <ion-app>
      <ion-router-outlet />
    </ion-app>
  `,
})
export class AppComponent implements OnInit {
  private polish = inject(PolishService);

  async ngOnInit() {
    try {
      const s = await this.polish.getSettings();
      applyTheme({ primary: s.themePrimary, bg: s.themeBg, surface: s.themeSurface, ink: s.themeInk });
    } catch { /* settings unavailable on first boot is fine */ }
  }
}
