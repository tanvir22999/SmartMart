import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  AttributeDefinitionDto, CreateBrandDto, CreateCategoryDto, MoveProductsDto, ProductDecisionDto, ReorderCategoriesDto,
  SetAttributesDto, UpdateAttributeDto, UpdateBrandDto, UpdateCategoryDto,
} from './dto/catalogue-admin.dto.js';
import { checkMove, indexCategories, MAX_CATEGORY_DEPTH } from './category-hierarchy.js';

const MAX_DEPTH = MAX_CATEGORY_DEPTH;
const MAX_ATTRIBUTES_PER_CATEGORY = 40;

@Injectable()
export class AdminCatalogueService {
  constructor(private readonly prisma: PrismaService) {}

  private async serializable<T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    try {
      return await this.prisma.$transaction(work, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error) {
      if ((error as { code?: string }).code === 'P2034') {
        throw new ConflictException('The catalogue changed concurrently. Please retry.');
      }
      throw error;
    }
  }

  private audit(tx: Prisma.TransactionClient | PrismaService, adminId: string, action: string, entityType: string, entityId: string, before: unknown, after: unknown, ip?: string) {
    return tx.auditLog.create({
      data: { actorId: adminId, action, entityType, entityId, before: before as Prisma.InputJsonValue, after: after as Prisma.InputJsonValue, ipAddress: ip },
    });
  }

  async createBrand(adminId: string, dto: CreateBrandDto, ip?: string) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const brand = await tx.brand.create({ data: { name: dto.name, nameBn: dto.nameBn } });
        await this.audit(tx, adminId, 'BRAND_CREATE', 'Brand', brand.id, undefined, { name: brand.name }, ip);
        return brand;
      });
    } catch (e) {
      if ((e as { code?: string }).code === 'P2002') throw new ConflictException('This brand already exists.');
      throw e;
    }
  }

  async createCategory(adminId: string, dto: CreateCategoryDto, ip?: string) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        let depth = 1;
        let cursor: string | null = dto.parentId ?? null;
        while (cursor) {
          const node = await tx.category.findUnique({
            where: { id: cursor },
            select: { parentId: true, isActive: true, isRestricted: true },
          });
          if (!node) throw new BadRequestException('Parent category not found.');
          if (!node.isActive || node.isRestricted) {
            throw new BadRequestException('Parent category is inactive or restricted.');
          }
          depth += 1;
          if (depth > MAX_DEPTH) {
            throw new BadRequestException(`Categories can be at most ${MAX_DEPTH} levels deep.`);
          }
          cursor = node.parentId;
        }

        const category = await tx.category.create({ data: dto });
        await this.audit(tx, adminId, 'CATEGORY_CREATE', 'Category', category.id, undefined, { slug: category.slug }, ip);
        return category;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code === 'P2002') throw new ConflictException('This slug is already used.');
      if (code === 'P2034') throw new ConflictException('The category hierarchy changed. Please retry.');
      throw e;
    }
  }

  async updateCategory(adminId: string, id: string, dto: UpdateCategoryDto, ip?: string) {
    return this.serializable(async (tx) => {
      const before = await tx.category.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('Category not found.');

      if (dto.isActive === false || dto.isRestricted === true) {
        const children = await tx.category.count({ where: { parentId: id } });
        if (children > 0) {
          throw new ConflictException('Deactivate or restrict child categories first.');
        }
      }

      const { parentId, ...rest } = dto;
      const moving = parentId !== undefined && parentId !== before.parentId;
      if (moving) {
        const all = await tx.category.findMany({ select: { id: true, parentId: true, isActive: true, isRestricted: true } });
        const verdict = checkMove(indexCategories(all), id, parentId);
        if (!verdict.ok) {
          if (verdict.reason === 'PARENT_MISSING') throw new BadRequestException('Parent category not found.');
          if (verdict.reason === 'SELF_OR_DESCENDANT') {
            throw new BadRequestException('A category cannot be moved under itself or one of its own subcategories.');
          }
          throw new BadRequestException(`Categories can be at most ${MAX_DEPTH} levels deep.`);
        }
        if (parentId) {
          const parent = all.find((c) => c.id === parentId);
          if (!parent?.isActive || parent.isRestricted) {
            throw new BadRequestException('Parent category is inactive or restricted.');
          }
        }
      }

      const after = await tx.category.update({
        where: { id },
        data: { ...rest, ...(moving ? { parentId } : {}) },
      });
      await this.audit(tx, adminId, moving ? 'CATEGORY_MOVE' : 'CATEGORY_UPDATE', 'Category', id, before, after, ip);
      return after;
    });
  }

  /** Every category, including inactive and restricted ones, with usage counts for the admin tree. */
  async listCategories() {
    const rows = await this.prisma.category.findMany({
      orderBy: [{ sortOrder: 'asc' }, { nameEn: 'asc' }],
      select: {
        id: true, parentId: true, nameEn: true, nameBn: true, slug: true,
        isActive: true, isRestricted: true, isPerishable: true, sortOrder: true,
        _count: { select: { products: true, children: true, sellers: true, attributes: true } },
      },
    });
    return rows.map(({ _count, ...row }) => ({
      ...row,
      productCount: _count.products,
      childCount: _count.children,
      sellerCount: _count.sellers,
      attributeCount: _count.attributes,
      // Mirrors removeCategory(): only an unused leaf can be deleted.
      deletable: _count.products + _count.children + _count.sellers === 0,
    }));
  }

  /** Sets sortOrder for all siblings under one parent in a single transaction. */
  async reorderCategories(adminId: string, dto: ReorderCategoriesDto, ip?: string) {
    const parentId = dto.parentId ?? null;
    return this.serializable(async (tx) => {
      const siblings = await tx.category.findMany({ where: { parentId }, select: { id: true, sortOrder: true } });
      const expected = new Set(siblings.map((c) => c.id));
      if (dto.orderedIds.length !== expected.size || dto.orderedIds.some((id) => !expected.has(id))) {
        throw new BadRequestException('orderedIds must list every category under the same parent exactly once.');
      }
      for (const [index, id] of dto.orderedIds.entries()) {
        await tx.category.update({ where: { id }, data: { sortOrder: index } });
      }
      await this.audit(
        tx, adminId, 'CATEGORY_REORDER', 'Category', parentId ?? 'ROOT',
        siblings.sort((a, b) => a.sortOrder - b.sortOrder).map((c) => c.id), dto.orderedIds, ip,
      );
      return { parentId, orderedIds: dto.orderedIds };
    });
  }

  /** Moves every product of a category to another leaf category, so the source can be deactivated. */
  async moveCategoryProducts(adminId: string, id: string, dto: MoveProductsDto, ip?: string) {
    if (dto.targetCategoryId === id) throw new BadRequestException('Choose a different target category.');
    return this.serializable(async (tx) => {
      const [source, target] = await Promise.all([
        tx.category.findUnique({ where: { id }, select: { id: true, slug: true } }),
        tx.category.findUnique({
          where: { id: dto.targetCategoryId },
          select: { id: true, slug: true, isActive: true, isRestricted: true, _count: { select: { children: true } } },
        }),
      ]);
      if (!source) throw new NotFoundException('Category not found.');
      if (!target) throw new BadRequestException('Target category not found.');
      if (!target.isActive || target.isRestricted) throw new BadRequestException('Target category is inactive or restricted.');
      if (target._count.children > 0) throw new BadRequestException('Products can only be moved to a category without subcategories.');

      // Products must already carry the target's required (non-variant) attributes.
      const required = await tx.attribute.findMany({
        where: { categoryId: target.id, isRequired: true, isVariant: false }, select: { key: true },
      });
      for (const { key } of required) {
        const missing = await tx.$queryRaw<Array<{ n: bigint }>>`
          SELECT count(*) AS n FROM "Product" p
          WHERE p."categoryId" = ${id}::uuid
            AND NOT jsonb_exists(COALESCE(p."attributes", '{}'::jsonb), ${key})`;
        if (Number(missing[0]?.n ?? 0) > 0) {
          throw new ConflictException(`Some products lack the target's required attribute "${key}".`);
        }
      }

      const moved = await tx.product.updateMany({ where: { categoryId: id }, data: { categoryId: target.id } });
      await this.audit(
        tx, adminId, 'CATEGORY_PRODUCTS_MOVE', 'Category', id,
        { slug: source.slug }, { targetCategoryId: target.id, targetSlug: target.slug, moved: moved.count }, ip,
      );
      return { moved: moved.count, targetCategoryId: target.id };
    });
  }

  /** Categories in use are deactivated rather than removed. */
  async removeCategory(adminId: string, id: string, ip?: string) {
    return this.serializable(async (tx) => {
      const category = await tx.category.findUnique({
        where: { id },
        select: { id: true, slug: true },
      });
      if (!category) throw new NotFoundException('Category not found.');

      const [products, children, sellers] = await Promise.all([
        tx.product.count({ where: { categoryId: id } }),
        tx.category.count({ where: { parentId: id } }),
        tx.sellerProfile.count({ where: { categoryId: id } }),
      ]);
      if (products + children + sellers > 0) {
        throw new ConflictException('This category is in use. Deactivate it instead of deleting it.');
      }

      await tx.category.delete({ where: { id } });
      await this.audit(tx, adminId, 'CATEGORY_DELETE', 'Category', id, { slug: category.slug }, undefined, ip);
    });
  }

  async setAttributes(adminId: string, categoryId: string, dto: SetAttributesDto, ip?: string) {
    const keys = dto.attributes.map((a) => a.key);
    if (new Set(keys).size !== keys.length) throw new BadRequestException('Attribute keys must be unique.');
    return this.serializable(async (tx) => {
      if (!(await tx.category.findUnique({ where: { id: categoryId }, select: { id: true } }))) {
        throw new NotFoundException('Category not found.');
      }
      const beforeRows = await tx.attribute.findMany({
        where: { categoryId },
        orderBy: { key: 'asc' },
      });
      const auditShape = (rows: typeof beforeRows) =>
        rows.map(({ key, labelEn, labelBn, dataType, unit, isRequired, isVariant }) => ({
          key, labelEn, labelBn, dataType, unit, isRequired, isVariant,
        }));

      // Refuse to remove keys still present in product or variant JSON. Otherwise
      // the data would become invisible and could no longer be validated.
      const removedKeys = beforeRows.map((row) => row.key).filter((key) => !keys.includes(key));
      if (await this.attributeKeysInUse(tx, categoryId, removedKeys)) {
        throw new ConflictException('Cannot remove category attributes used by existing products or variants.');
      }

      // Definitions are upserted; keys no longer listed are removed.
      await tx.attribute.deleteMany({ where: { categoryId, key: { notIn: keys } } });
      for (const a of dto.attributes) {
        const data = { labelEn: a.labelEn, labelBn: a.labelBn, dataType: a.dataType, unit: a.unit ?? null, isRequired: a.isRequired ?? false, isVariant: a.isVariant ?? false };
        await tx.attribute.upsert({ where: { categoryId_key: { categoryId, key: a.key } }, create: { categoryId, key: a.key, ...data }, update: data });
      }

      const afterRows = await tx.attribute.findMany({
        where: { categoryId },
        orderBy: { key: 'asc' },
      });
      await this.audit(
        tx,
        adminId,
        'CATEGORY_ATTRIBUTES_SET',
        'Category',
        categoryId,
        auditShape(beforeRows),
        auditShape(afterRows),
        ip,
      );
      return afterRows;
    });
  }

  /** True when any product or variant of the category still stores a value under one of the keys. */
  private async attributeKeysInUse(tx: Prisma.TransactionClient, categoryId: string, keys: string[]) {
    if (!keys.length) return false;
    const keyArray = Prisma.join(keys.map((key) => Prisma.sql`${key}`));
    const usage = await tx.$queryRaw<Array<{ used: boolean }>>`
      SELECT
        EXISTS (
          SELECT 1 FROM "Product" p
          WHERE p."categoryId" = ${categoryId}::uuid
            AND jsonb_exists_any(COALESCE(p."attributes", '{}'::jsonb), ARRAY[${keyArray}]::text[])
        )
        OR EXISTS (
          SELECT 1 FROM "ProductVariant" v
          INNER JOIN "Product" p ON p."id" = v."productId"
          WHERE p."categoryId" = ${categoryId}::uuid
            AND jsonb_exists_any(COALESCE(v."attributes", '{}'::jsonb), ARRAY[${keyArray}]::text[])
        ) AS "used"`;
    return Boolean(usage[0]?.used);
  }

  async listAttributes(categoryId: string) {
    if (!(await this.prisma.category.findUnique({ where: { id: categoryId }, select: { id: true } }))) {
      throw new NotFoundException('Category not found.');
    }
    return this.prisma.attribute.findMany({ where: { categoryId }, orderBy: { key: 'asc' } });
  }

  async createAttribute(adminId: string, categoryId: string, dto: AttributeDefinitionDto, ip?: string) {
    try {
      return await this.serializable(async (tx) => {
        if (!(await tx.category.findUnique({ where: { id: categoryId }, select: { id: true } }))) {
          throw new NotFoundException('Category not found.');
        }
        if ((await tx.attribute.count({ where: { categoryId } })) >= MAX_ATTRIBUTES_PER_CATEGORY) {
          throw new BadRequestException(`A category can have at most ${MAX_ATTRIBUTES_PER_CATEGORY} attributes.`);
        }
        const attribute = await tx.attribute.create({
          data: {
            categoryId, key: dto.key, labelEn: dto.labelEn, labelBn: dto.labelBn, dataType: dto.dataType,
            unit: dto.unit || null, isRequired: dto.isRequired ?? false, isVariant: dto.isVariant ?? false,
          },
        });
        await this.audit(tx, adminId, 'ATTRIBUTE_CREATE', 'Attribute', attribute.id, undefined, attribute, ip);
        return attribute;
      });
    } catch (e) {
      if ((e as { code?: string }).code === 'P2002') throw new ConflictException('This attribute key already exists in the category.');
      throw e;
    }
  }

  /** The key is immutable. Type and placement cannot change once products store values for it. */
  async updateAttribute(adminId: string, id: string, dto: UpdateAttributeDto, ip?: string) {
    return this.serializable(async (tx) => {
      const before = await tx.attribute.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('Attribute not found.');
      const typeChanges = dto.dataType !== undefined && dto.dataType !== before.dataType;
      const placementChanges = dto.isVariant !== undefined && dto.isVariant !== before.isVariant;
      if ((typeChanges || placementChanges) && (await this.attributeKeysInUse(tx, before.categoryId, [before.key]))) {
        throw new ConflictException('The type or variant setting cannot change while products use this attribute.');
      }
      const { unit, ...rest } = dto;
      const after = await tx.attribute.update({
        where: { id },
        data: { ...rest, ...(unit !== undefined ? { unit: unit || null } : {}) },
      });
      await this.audit(tx, adminId, 'ATTRIBUTE_UPDATE', 'Attribute', id, before, after, ip);
      return after;
    });
  }

  async removeAttribute(adminId: string, id: string, ip?: string) {
    return this.serializable(async (tx) => {
      const before = await tx.attribute.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('Attribute not found.');
      if (await this.attributeKeysInUse(tx, before.categoryId, [before.key])) {
        throw new ConflictException('Cannot remove an attribute used by existing products or variants.');
      }
      await tx.attribute.delete({ where: { id } });
      await this.audit(tx, adminId, 'ATTRIBUTE_DELETE', 'Attribute', id, before, undefined, ip);
    });
  }

  async listBrands(q?: string) {
    const rows = await this.prisma.brand.findMany({
      where: q ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { nameBn: { contains: q, mode: 'insensitive' } }] } : undefined,
      orderBy: { name: 'asc' },
      take: 500,
      include: { _count: { select: { products: true } } },
    });
    return rows.map(({ _count, ...brand }) => ({ ...brand, productCount: _count.products }));
  }

  async updateBrand(adminId: string, id: string, dto: UpdateBrandDto, ip?: string) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const before = await tx.brand.findUnique({ where: { id } });
        if (!before) throw new NotFoundException('Brand not found.');
        const after = await tx.brand.update({ where: { id }, data: dto });
        await this.audit(tx, adminId, 'BRAND_UPDATE', 'Brand', id, before, after, ip);
        return after;
      });
    } catch (e) {
      if ((e as { code?: string }).code === 'P2002') throw new ConflictException('This brand already exists.');
      throw e;
    }
  }

  /** Moves all products of the source brand to the target, then removes the source. Nothing is orphaned. */
  async mergeBrands(adminId: string, sourceId: string, targetId: string, ip?: string) {
    if (sourceId === targetId) throw new BadRequestException('Choose a different brand to merge into.');
    return this.serializable(async (tx) => {
      const [source, target] = await Promise.all([
        tx.brand.findUnique({ where: { id: sourceId } }),
        tx.brand.findUnique({ where: { id: targetId } }),
      ]);
      if (!source) throw new NotFoundException('Brand not found.');
      if (!target) throw new BadRequestException('Target brand not found.');
      if (!target.isActive) throw new BadRequestException('Target brand is inactive.');

      const moved = await tx.product.updateMany({ where: { brandId: sourceId }, data: { brandId: targetId } });
      const remaining = await tx.product.count({ where: { brandId: sourceId } });
      if (remaining > 0) throw new ConflictException('Products changed during the merge. Please retry.');
      await tx.brand.delete({ where: { id: sourceId } });
      await this.audit(
        tx, adminId, 'BRAND_MERGE', 'Brand', sourceId,
        source, { mergedInto: targetId, targetName: target.name, movedProducts: moved.count }, ip,
      );
      return { targetId, movedProducts: moved.count };
    });
  }

  products(status: 'PENDING' | 'ACTIVE' | 'REJECTED' = 'PENDING') {
    return this.prisma.product.findMany({
      where: { status },
      orderBy: { createdAt: 'asc' },
      take: 100,
      select: {
        id: true, nameEn: true, nameBn: true, model: true, status: true, attributes: true, createdAt: true,
        category: { select: { id: true, nameEn: true } }, brand: { select: { id: true, name: true } },
        variants: { select: { id: true, variantKey: true, gtin: true, attributes: true } },
      },
    });
  }

  async decideProduct(adminId: string, id: string, dto: ProductDecisionDto, ip?: string) {
    if (dto.decision === 'REJECT' && !dto.reason) {
      throw new BadRequestException('A reason is required to reject.');
    }
    const status = dto.decision === 'APPROVE' ? 'ACTIVE' : 'REJECTED';

    return this.prisma.$transaction(async (tx) => {
      const changed = await tx.product.updateMany({
        where: { id, status: 'PENDING' },
        data: { status },
      });
      if (changed.count !== 1) {
        const existing = await tx.product.findUnique({ where: { id }, select: { id: true } });
        if (!existing) throw new NotFoundException('Product not found.');
        throw new ConflictException('This product was already reviewed.');
      }

      const updated = await tx.product.findUnique({
        where: { id },
        select: { id: true, status: true },
      });
      if (!updated) throw new NotFoundException('Product not found.');
      await this.audit(tx, adminId, `PRODUCT_${status}`, 'Product', id, { status: 'PENDING' }, { status, reason: dto.reason }, ip);
      return updated;
    });
  }
}
