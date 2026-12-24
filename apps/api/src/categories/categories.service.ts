import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export type CategoryAttribute = {
  key: string;
  labelEn: string;
  labelBn: string;
  dataType: 'TEXT' | 'NUMBER' | 'BOOLEAN';
  unit: string | null;
  isRequired: boolean;
  isVariant: boolean;
};

export type CategoryNode = {
  id: string;
  name: string;
  nameEn: string;
  nameBn: string;
  slug: string;
  attributes: CategoryAttribute[];
  children: CategoryNode[];
};

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Active categories and their public attribute definitions as a tree. */
  async tree(lang: 'bn' | 'en'): Promise<CategoryNode[]> {
        let rows: Array<{
      id: string;
      parentId: string | null;
      nameEn: string;
      nameBn: string;
      slug: string;
      attributes: CategoryAttribute[];
    }>;
    try {
      rows = await this.prisma.category.findMany({
        where: { isActive: true, isRestricted: false },
        orderBy: [{ sortOrder: 'asc' }, { nameEn: 'asc' }],
        include: {
          attributes: {
            select: {
              key: true,
              labelEn: true,
              labelBn: true,
              dataType: true,
              unit: true,
              isRequired: true,
              isVariant: true,
            },
            orderBy: { key: 'asc' },
          },
        },
      });
    } catch {
      const fallbackRows = await this.prisma.category.findMany({
        where: { isActive: true, isRestricted: false },
        orderBy: [{ sortOrder: 'asc' }, { nameEn: 'asc' }],
      });
      rows = fallbackRows.map((r) => ({ ...r, attributes: [] }));
    }

    const build = (parentId: string | null): CategoryNode[] =>
      rows
        .filter((row) => row.parentId === parentId)
        .map((row) => ({
          id: row.id,
          name: lang === 'en' ? row.nameEn : row.nameBn,
          nameEn: row.nameEn,
          nameBn: row.nameBn,
          slug: row.slug,
          attributes: row.attributes,
          children: build(row.id),
        }));

    return build(null);
  }
}
