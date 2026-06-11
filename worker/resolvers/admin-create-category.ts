import type { ResolverContext, DbCategoryRow } from '../lib/types';
import { requireAdmin } from '../lib/auth/require';
import { mapCategory } from '../lib/catalog/map-rows';

interface Input {
  parentId?: string | null;
  slug: string;
  name: string;
  sortOrder?: number | null;
  imageUrl?: string | null;
}

export default async function adminCreateCategory(
  _parent: unknown,
  args: { input: Input },
  ctx: ResolverContext,
) {
  const auth = requireAdmin(ctx);

  const dup = await ctx.db
    .prepare(`SELECT id FROM product_categories WHERE tenant_id = ? AND slug = ?`)
    .bind(auth.tenantId, args.input.slug)
    .first<{ id: string }>();
  if (dup) throw new Error(`slug "${args.input.slug}" already taken`);

  const id = `CAT-${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();
  await ctx.db
    .prepare(
      `INSERT INTO product_categories (id, tenant_id, parent_id, slug, name, sort_order, image_url, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      id,
      auth.tenantId,
      args.input.parentId ?? null,
      args.input.slug,
      args.input.name,
      args.input.sortOrder ?? 0,
      args.input.imageUrl ?? null,
      now,
      now,
    )
    .run();
  const row = await ctx.db
    .prepare(`SELECT * FROM product_categories WHERE id = ?`)
    .bind(id)
    .first<DbCategoryRow>();
  return mapCategory(row!);
}
