import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export type CategoryNode = {
  id: string;
  name: string;
  nameEn: string;
  nameBn: string;
  slug: string;
  children: CategoryNode[];
};

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Active categories as a tree. Children of an inactive parent are hidden. */
  async tree(lang: 'bn' | 'en'): Promise<CategoryNode[]> {
    const rows = await this.prisma.category.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { nameEn: 'asc' }],
    });

    const build = (parentId: string | null): CategoryNode[] =>
      rows
        .filter((row) => row.parentId === parentId)
        .map((row) => ({
          id: row.id,
          name: lang === 'en' ? row.nameEn : row.nameBn,
          nameEn: row.nameEn,
          nameBn: row.nameBn,
          slug: row.slug,
          children: build(row.id),
        }));

    return build(null);
  }
}
