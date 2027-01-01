import { PRODUCT_GENDERS } from '@storeflow/shared';
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  customType,
  index,
  integer,
  pgTable,
  text,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { createdAt, id, oneOf, tenantFk, tenantKey, updatedAt } from './columns.js';
import { retailerId } from './identity.js';

const tsvector = customType<{ data: string }>({ dataType: () => 'tsvector' });

export const categories = pgTable(
  'categories',
  {
    id: id(),
    retailerId: retailerId(),
    name: text('name').notNull(),
    parentId: uuid('parent_id'), // null = top level
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    tenantKey('categories_retailer_id_unique', t),
    tenantFk('categories_parent_fk', t, t.parentId, t),
    // nullsNotDistinct: two top-level categories with the same name also clash.
    unique('categories_parent_name_unique').on(t.retailerId, t.parentId, t.name).nullsNotDistinct(),
    check('categories_not_own_parent_check', sql`${t.parentId} <> ${t.id}`),
  ],
);

export const sizeScales = pgTable(
  'size_scales',
  {
    id: id(),
    retailerId: retailerId(),
    name: text('name').notNull(),
    sizes: text('sizes').array().notNull(), // in display order: XS, S, M, L, XL
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    tenantKey('size_scales_retailer_id_unique', t),
    unique('size_scales_retailer_name_unique').on(t.retailerId, t.name),
    check('size_scales_sizes_check', sql`cardinality(${t.sizes}) > 0`),
  ],
);

export const products = pgTable(
  'products',
  {
    id: id(),
    retailerId: retailerId(),
    styleCode: text('style_code').notNull(), // first part of every SKU: SHIRT123 in SHIRT123-BLU-M
    name: text('name').notNull(),
    brand: text('brand').notNull(),
    gender: text('gender', { enum: PRODUCT_GENDERS }).notNull(),
    season: text('season'),
    material: text('material'),
    careNotes: text('care_notes'),
    categoryId: uuid('category_id').notNull(),
    sizeScaleId: uuid('size_scale_id').notNull(),
    mrpMinor: integer('mrp_minor').notNull(),
    isActive: boolean('is_active').notNull().default(true),
    // Postgres fills this itself. A match in the name ranks above brand, then material.
    searchVector: tsvector('search_vector').generatedAlwaysAs(
      sql`setweight(to_tsvector('english', name), 'A') || setweight(to_tsvector('english', brand), 'B') || setweight(to_tsvector('english', coalesce(material, '')), 'C')`,
    ),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    tenantKey('products_retailer_id_unique', t),
    tenantFk('products_category_fk', t, t.categoryId, categories),
    tenantFk('products_size_scale_fk', t, t.sizeScaleId, sizeScales),
    unique('products_retailer_style_code_unique').on(t.retailerId, t.styleCode),
    index('products_category_idx').on(t.categoryId),
    index('products_search_idx').using('gin', t.searchVector),
    check('products_gender_check', oneOf(t.gender, PRODUCT_GENDERS)),
    check('products_mrp_check', sql`${t.mrpMinor} > 0`),
  ],
);

export const variants = pgTable(
  'variants',
  {
    id: id(),
    retailerId: retailerId(),
    productId: uuid('product_id').notNull(),
    sku: text('sku').notNull(),
    size: text('size').notNull(),
    sizeRank: integer('size_rank').notNull(),
    colour: text('colour').notNull(),
    colourHex: text('colour_hex').notNull(),
    // Must be <= products.mrp_minor. A CHECK cannot read another table, so US-12 and US-14 enforce it.
    priceMinor: integer('price_minor').notNull(),
    barcode: text('barcode'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    tenantKey('variants_retailer_id_unique', t),
    tenantFk('variants_product_fk', t, t.productId, products),
    unique('variants_retailer_sku_unique').on(t.retailerId, t.sku),
    unique('variants_retailer_barcode_unique').on(t.retailerId, t.barcode),
    unique('variants_product_colour_size_unique').on(t.productId, t.colour, t.size),
    check('variants_price_check', sql`${t.priceMinor} > 0`),
    check('variants_colour_hex_check', sql`${t.colourHex} ~ '^#[0-9A-Fa-f]{6}$'`),
  ],
);

export const variantImages = pgTable(
  'variant_images',
  {
    id: id(),
    retailerId: retailerId(),
    productId: uuid('product_id').notNull(),
    colour: text('colour').notNull(),
    url: text('url').notNull(),
    sort: integer('sort').notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    tenantFk('variant_images_product_fk', t, t.productId, products),
    index('variant_images_product_colour_idx').on(t.productId, t.colour, t.sort),
  ],
);
