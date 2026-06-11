import { Component, inject, signal, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  IonContent,
  IonHeader,
  IonTitle,
  IonToolbar,
  IonButtons,
  IonBackButton,
  IonButton,
  IonList,
  IonItem,
  IonInput,
  IonText,
  IonCard,
  IonCardHeader,
  IonCardTitle,
  IonCardContent,
  IonLabel,
  AlertController,
  ToastController,
} from '@ionic/angular/standalone';
import { CatalogService, Category } from '../../../services/catalog.service';
import { PageHeaderComponent } from '../../../shell/page-header.component';

@Component({
  selector: 'resohaus-admin-categories-page',
  standalone: true,
  imports: [
    FormsModule,
    PageHeaderComponent,
    IonContent,
    IonHeader,
    IonTitle,
    IonToolbar,
    IonButtons,
    IonBackButton,
    IonButton,
    IonList,
    IonItem,
    IonInput,
    IonText,
    IonCard,
    IonCardHeader,
    IonCardTitle,
    IonCardContent,
    IonLabel,
  ],
  template: `
    <resohaus-page-header>
      <ion-back-button toolbar-start defaultHref="/admin" />
    </resohaus-page-header>
    <ion-content class="ion-padding">
      <h1 class="page-title">Admin · Categories</h1>
      <ion-card>
        <ion-card-header>
          <ion-card-title>Categories</ion-card-title>
        </ion-card-header>
        <ion-card-content>
          @if (loading()) {
            <ion-text>Loading…</ion-text>
          } @else if (categories().length === 0) {
            <ion-text>No categories yet.</ion-text>
          } @else {
            <ion-list>
              @for (c of categories(); track c.id) {
                <ion-item class="cat-row">
                  @if (c.imageUrl) {
                    <img [src]="c.imageUrl" [alt]="c.name" class="cat-thumb" slot="start" />
                  } @else {
                    <span class="cat-thumb cat-thumb-empty" slot="start" aria-hidden="true">—</span>
                  }
                  <ion-label>
                    <h3>{{ c.name }}</h3>
                    <p>{{ c.slug }} · sort {{ c.sortOrder }}</p>
                  </ion-label>
                  <ion-button
                    slot="end"
                    fill="clear"
                    size="small"
                    (click)="editImage(c)"
                  >
                    Image
                  </ion-button>
                  <ion-button
                    slot="end"
                    fill="outline"
                    color="danger"
                    size="small"
                    [disabled]="deletingId() === c.id"
                    (click)="confirmDelete(c)"
                  >
                    {{ deletingId() === c.id ? 'Deleting…' : 'Delete' }}
                  </ion-button>
                </ion-item>
              }
            </ion-list>
          }
        </ion-card-content>
      </ion-card>

      <ion-card>
        <ion-card-header>
          <ion-card-title>Add category</ion-card-title>
        </ion-card-header>
        <ion-card-content>
          <ion-list>
            <ion-item>
              <ion-input label="Name" labelPlacement="stacked" [(ngModel)]="newCat.name" (ionInput)="onName()" />
            </ion-item>
            <ion-item>
              <ion-input label="Slug" labelPlacement="stacked" [(ngModel)]="newCat.slug" />
            </ion-item>
            <ion-item>
              <ion-input
                label="Sort order"
                labelPlacement="stacked"
                type="number"
                [(ngModel)]="newCat.sortOrder"
              />
            </ion-item>
            <ion-item>
              <ion-input
                label="Cover image URL (optional)"
                labelPlacement="stacked"
                placeholder="https://…"
                [(ngModel)]="newCat.imageUrl"
              />
            </ion-item>
          </ion-list>
          <ion-button expand="block" (click)="add()" [disabled]="!newCat.name || !newCat.slug">
            Add
          </ion-button>
        </ion-card-content>
      </ion-card>
    </ion-content>
  `,
  styles: [`
    .cat-thumb {
      width: 48px; height: 48px;
      object-fit: cover;
      border-radius: var(--lokal-radius, 4px);
      border: 1px solid var(--lokal-border, #d9d8d2);
      background: var(--lokal-surface, #ffffff);
      margin-right: 12px;
    }
    .cat-thumb-empty {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: var(--lokal-ink-muted, #9a9a98);
      font-size: 0.85rem;
    }
  `],
})
export class CategoriesPage implements OnInit {
  private catalog = inject(CatalogService);
  private toast = inject(ToastController);
  private alert = inject(AlertController);

  categories = signal<Category[]>([]);
  loading = signal(true);
  deletingId = signal<string | null>(null);
  newCat = { name: '', slug: '', sortOrder: 0, imageUrl: '' };

  async ngOnInit() {
    await this.refresh();
  }

  async refresh() {
    this.loading.set(true);
    try {
      this.categories.set(await this.catalog.listCategories());
    } finally {
      this.loading.set(false);
    }
  }

  onName() {
    if (!this.newCat.slug) {
      this.newCat.slug = this.newCat.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
    }
  }

  async add() {
    try {
      await this.catalog.adminCreateCategory({
        name: this.newCat.name,
        slug: this.newCat.slug,
        sortOrder: Number(this.newCat.sortOrder) || 0,
        imageUrl: this.newCat.imageUrl || null,
      });
      this.newCat = { name: '', slug: '', sortOrder: 0, imageUrl: '' };
      await this.refresh();
    } catch (err) {
      const t = await this.toast.create({
        message: err instanceof Error ? err.message : 'Add failed',
        duration: 3000,
        color: 'danger',
      });
      await t.present();
    }
  }

  async editImage(c: Category): Promise<void> {
    const a = await this.alert.create({
      header: `Cover image · ${c.name}`,
      message: 'Paste an image URL. Leave blank to fall back to the first product photo in this category.',
      inputs: [
        {
          name: 'imageUrl',
          type: 'url',
          placeholder: 'https://…',
          value: c.imageUrl ?? '',
        },
      ],
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Save',
          handler: (data: { imageUrl: string }) => {
            const url = (data.imageUrl ?? '').trim();
            void this.saveImage(c.id, url || null);
          },
        },
      ],
    });
    await a.present();
  }

  private async saveImage(id: string, imageUrl: string | null) {
    try {
      await this.catalog.adminUpdateCategory(id, { imageUrl });
      await this.refresh();
    } catch (err) {
      const t = await this.toast.create({
        message: err instanceof Error ? err.message : 'Save failed',
        duration: 3000,
        color: 'danger',
      });
      await t.present();
    }
  }

  async confirmDelete(c: Category): Promise<void> {
    const a = await this.alert.create({
      header: `Delete "${c.name}"?`,
      message:
        'This removes the category. Products assigned to it will lose this assignment but stay in the catalog.',
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Delete',
          role: 'destructive',
          handler: () => { void this.del(c.id); },
        },
      ],
    });
    await a.present();
  }

  async del(id: string) {
    this.deletingId.set(id);
    try {
      await this.catalog.adminDeleteCategory(id);
      await this.refresh();
    } catch (err) {
      const t = await this.toast.create({
        message: err instanceof Error ? err.message : 'Delete failed',
        duration: 3000,
        color: 'danger',
      });
      await t.present();
    } finally {
      this.deletingId.set(null);
    }
  }
}
