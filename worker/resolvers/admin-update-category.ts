import type { ResolverContext, DbCategoryRow } from '../lib/types';
import { requireAdmin } from '../lib/auth/require';
import { mapCategory } from '../lib/catalog/map-rows';

interface Input {
  parentId?: string | null;
  slug?: string;
  name?: string;
  sortOrder?: number;
  imageUrl?: string | null;
}

export default async function adminUpdateCategory(
  _parent: unknown,
  args: { id: string; input: Input },
  ctx: ResolverContext,
) {
  const auth = requireAdmin(ctx);

  const existing = await ctx.db
    .prepare(`SELECT * FROM product_categories WHERE id = ? AND tenant_id = ?`)
    .bind(args.id, auth.tenantId)
    .first<DbCategoryRow>();
  if (!existing) throw new Error('Category not found');

  const sets: string[] = [];
  const params: unknown[] = [];
  if (args.input.slug !== undefined) {
    sets.push('slug = ?');
    params.push(args.input.slug);
  }
  if (args.input.name !== undefined) {
    sets.push('name = ?');
    params.push(args.input.name);
  }
  if (args.input.parentId !== undefined) {
    sets.push('parent_id = ?');
    params.push(args.input.parentId);
  }
  if (args.input.sortOrder !== undefined) {
    sets.push('sort_order = ?');
    params.push(args.input.sortOrder);
  }
  if (args.input.imageUrl !== undefined) {
    sets.push('image_url = ?');
    params.push(args.input.imageUrl);
  }
  if (sets.length === 0) return mapCategory(existing);

  sets.push('updated_at = ?');
  params.push(new Date().toISOString());
  params.push(args.id);

  await ctx.db
    .prepare(`UPDATE product_categories SET ${sets.join(', ')} WHERE id = ?`)
    .bind(...params)
    .run();

  const row = await ctx.db
    .prepare(`SELECT * FROM product_categories WHERE id = ?`)
    .bind(args.id)
    .first<DbCategoryRow>();
  return mapCategory(row!);
}
