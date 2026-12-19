import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  CreateBrandDto, CreateCategoryDto, ProductDecisionDto, SetAttributesDto, UpdateCategoryDto,
} from './dto/catalogue-admin.dto.js';

const MAX_DEPTH = 3;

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

  /** Every category, including inactive and restricted ones, with usage counts for the admin tree. */
  async listCategories() {
    const rows = await this.prisma.category.findMany({
      orderBy: [{ sortOrder: 'asc' }, { nameEn: 'asc' }],
      select: {
        id: true, parentId: true, nameEn: true, nameBn: true, slug: true,
        isActive: true, isRestricted: true, isPerishable: true, sortOrder: true,
        _count: { select: { products: true, children: true, sellers: true } },
      },
    });
    return rows.map(({ _count, ...row }) => ({
      ...row,
      productCount: _count.products,
      childCount: _count.children,
      sellerCount: _count.sellers,
      // Mirrors removeCategory(): only an unused leaf can be deleted.
      deletable: _count.products + _count.children + _count.sellers === 0,
    }));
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
    try {
      return await this.prisma.$transaction(async (tx) => {
        const before = await tx.category.findUnique({ where: { id } });
        if (!before) throw new NotFoundException('Category not found.');

        if (dto.isActive === false || dto.isRestricted === true) {
          const children = await tx.category.count({ where: { parentId: id } });
          if (children > 0) {
            throw new ConflictException('Deactivate or restrict child categories first.');
          }
        }

        const after = await tx.category.update({ where: { id }, data: dto });
        await this.audit(tx, adminId, 'CATEGORY_UPDATE', 'Category', id, before, after, ip);
        return after;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (e) {
      if ((e as { code?: string }).code === 'P2034') {
        throw new ConflictException('The category hierarchy changed. Please retry.');
      }
      throw e;
    }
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
      if (removedKeys.length) {
        const keyArray = Prisma.join(removedKeys.map((key) => Prisma.sql`${key}`));
        const usage = await tx.$queryRaw<Array<{ used: boolean }>>`
          SELECT
            EXISTS (
              SELECT 1
              FROM "Product" p
              WHERE p."categoryId" = ${categoryId}::uuid
                AND jsonb_exists_any(COALESCE(p."attributes", '{}'::jsonb), ARRAY[${keyArray}]::text[])
            )
            OR EXISTS (
              SELECT 1
              FROM "ProductVariant" v
              INNER JOIN "Product" p ON p."id" = v."productId"
              WHERE p."categoryId" = ${categoryId}::uuid
                AND jsonb_exists_any(COALESCE(v."attributes", '{}'::jsonb), ARRAY[${keyArray}]::text[])
            ) AS "used"
        `;
        if (usage[0]?.used) {
          throw new ConflictException('Cannot remove category attributes used by existing products or variants.');
        }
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
