import { Injectable, inject } from '@angular/core';
import { GraphqlService } from './graphql.service';

export interface Product {
  id: string;
  slug: string;
  name: string;
  tagline?: string | null;
  description?: string | null;
  status: 'draft' | 'active' | 'archived';
  basePriceCents: number;
  currency: string;
  isTaxExempt: boolean;
  isCustomizable: boolean;
  customizationTextEnabled: boolean;
  customizationPhotoEnabled: boolean;
  variants: ProductVariant[];
  images: ProductImage[];
  categories: Category[];
  createdAt: string;
  updatedAt: string;
}

export interface ProductVariant {
  id: string;
  productId: string;
  sku: string;
  optionLabel: string;
  priceCents: number;
  weightG?: number | null;
}

export interface ProductImage {
  id: string;
  productId: string;
  assetId: string;
  altText?: string | null;
  position: number;
  url?: string | null;
}

export interface Category {
  id: string;
  parentId?: string | null;
  slug: string;
  name: string;
  sortOrder: number;
  imageUrl?: string | null;
}

const PRODUCT_FIELDS = `
  id slug name tagline description status basePriceCents currency isTaxExempt
  isCustomizable customizationTextEnabled customizationPhotoEnabled
  createdAt updatedAt
  variants { id productId sku optionLabel priceCents weightG }
  images { id productId assetId altText position url }
  categories { id slug name sortOrder }
`;

@Injectable({ providedIn: 'root' })
export class CatalogService {
  private gql = inject(GraphqlService);

  // --- Public ---

  async listProducts(opts?: { categoryId?: string; status?: string }): Promise<Product[]> {
    const data = await this.gql.query<{ listProducts: Product[] }>(
      `query L($c: ID, $s: ProductStatus) { listProducts(categoryId: $c, status: $s) { ${PRODUCT_FIELDS} } }`,
      { c: opts?.categoryId ?? null, s: opts?.status ?? null },
    );
    return data.listProducts;
  }

  async getProduct(slug: string): Promise<Product | null> {
    const data = await this.gql.query<{ getProduct: Product | null }>(
      `query G($slug: String!) { getProduct(slug: $slug) { ${PRODUCT_FIELDS} } }`,
      { slug },
    );
    return data.getProduct;
  }

  async listCategories(): Promise<Category[]> {
    const data = await this.gql.query<{ listCategories: Category[] }>(
      `query { listCategories { id parentId slug name sortOrder imageUrl } }`,
    );
    return data.listCategories;
  }

  async searchProducts(query: string): Promise<Product[]> {
    const data = await this.gql.query<{ searchProducts: Product[] }>(
      `query S($q: String!) { searchProducts(query: $q) { ${PRODUCT_FIELDS} } }`,
      { q: query },
    );
    return data.searchProducts;
  }

  // --- Admin ---

  async adminListProducts(opts?: { status?: ('draft' | 'active' | 'archived')[] | null }): Promise<Product[]> {
    const data = await this.gql.query<{ adminListProducts: Product[] }>(
      `query L($s: [ProductStatus!]) { adminListProducts(status: $s) { ${PRODUCT_FIELDS} } }`,
      { s: opts?.status ?? null },
    );
    return data.adminListProducts;
  }

  async adminGetProduct(id: string): Promise<Product | null> {
    const data = await this.gql.query<{ adminGetProduct: Product | null }>(
      `query G($id: ID!) { adminGetProduct(id: $id) { ${PRODUCT_FIELDS} } }`,
      { id },
    );
    return data.adminGetProduct;
  }

  async adminCreateProduct(input: Partial<Product> & { slug: string; name: string; basePriceCents: number; categoryIds?: string[] }): Promise<Product> {
    const data = await this.gql.mutate<{ adminCreateProduct: Product }>(
      `mutation C($i: AdminCreateProductInput!) { adminCreateProduct(input: $i) { ${PRODUCT_FIELDS} } }`,
      { i: input },
    );
    return data.adminCreateProduct;
  }

  async adminUpdateProduct(id: string, input: Partial<Product> & { categoryIds?: string[] }): Promise<Product> {
    const data = await this.gql.mutate<{ adminUpdateProduct: Product }>(
      `mutation U($id: ID!, $i: AdminUpdateProductInput!) { adminUpdateProduct(id: $id, input: $i) { ${PRODUCT_FIELDS} } }`,
      { id, i: input },
    );
    return data.adminUpdateProduct;
  }

  async adminArchiveProduct(id: string): Promise<Product> {
    const data = await this.gql.mutate<{ adminArchiveProduct: Product }>(
      `mutation A($id: ID!) { adminArchiveProduct(id: $id) { ${PRODUCT_FIELDS} } }`,
      { id },
    );
    return data.adminArchiveProduct;
  }

  async adminUpsertVariant(input: { productId: string; sku: string; optionLabel: string; priceCents: number; weightG?: number | null }): Promise<ProductVariant> {
    const data = await this.gql.mutate<{ adminUpsertVariant: ProductVariant }>(
      `mutation V($i: AdminUpsertVariantInput!) { adminUpsertVariant(input: $i) { id productId sku optionLabel priceCents weightG } }`,
      { i: input },
    );
    return data.adminUpsertVariant;
  }

  async adminDeleteVariant(id: string): Promise<boolean> {
    const data = await this.gql.mutate<{ adminDeleteVariant: boolean }>(
      `mutation D($id: ID!) { adminDeleteVariant(id: $id) }`,
      { id },
    );
    return data.adminDeleteVariant;
  }

  async adminCreateCategory(input: { parentId?: string | null; slug: string; name: string; sortOrder?: number; imageUrl?: string | null }): Promise<Category> {
    const data = await this.gql.mutate<{ adminCreateCategory: Category }>(
      `mutation C($i: AdminCreateCategoryInput!) { adminCreateCategory(input: $i) { id parentId slug name sortOrder imageUrl } }`,
      { i: input },
    );
    return data.adminCreateCategory;
  }

  async adminUpdateCategory(id: string, input: Partial<Category>): Promise<Category> {
    const data = await this.gql.mutate<{ adminUpdateCategory: Category }>(
      `mutation U($id: ID!, $i: AdminUpdateCategoryInput!) { adminUpdateCategory(id: $id, input: $i) { id parentId slug name sortOrder imageUrl } }`,
      { id, i: input },
    );
    return data.adminUpdateCategory;
  }

  async adminDeleteCategory(id: string): Promise<boolean> {
    const data = await this.gql.mutate<{ adminDeleteCategory: boolean }>(
      `mutation D($id: ID!) { adminDeleteCategory(id: $id) }`,
      { id },
    );
    return data.adminDeleteCategory;
  }

  async adminAttachProductImage(input: { productId: string; assetId: string; altText?: string; position?: number }): Promise<ProductImage> {
    const data = await this.gql.mutate<{ adminAttachProductImage: ProductImage }>(
      `mutation A($i: AttachProductImageInput!) { adminAttachProductImage(input: $i) { id productId assetId altText position url } }`,
      { i: input },
    );
    return data.adminAttachProductImage;
  }

  async adminUploadProductImage(input: {
    productId: string;
    fileName: string;
    mimeType: string;
    base64Data: string;
    altText?: string | null;
    position?: number | null;
  }): Promise<ProductImage> {
    const data = await this.gql.mutate<{ adminUploadProductImage: ProductImage }>(
      `mutation U($i: AdminUploadProductImageInput!) {
        adminUploadProductImage(input: $i) { id productId assetId altText position url }
      }`,
      { i: input },
    );
    return data.adminUploadProductImage;
  }

  async adminDetachProductImage(productImageId: string, trash = false): Promise<boolean> {
    const data = await this.gql.mutate<{ adminDetachProductImage: boolean }>(
      `mutation D($id: ID!, $t: Boolean) { adminDetachProductImage(productImageId: $id, trash: $t) }`,
      { id: productImageId, t: trash },
    );
    return data.adminDetachProductImage;
  }
}
