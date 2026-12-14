import { Injectable } from '@nestjs/common';
import { PrismaService } from './prisma/prisma.service.js';

@Injectable()
export class AppService {
  constructor(private readonly prisma: PrismaService) {}

  getHello(): string {
    return 'Hello World!';
  }

  async checkDatabase() {
    try {
      const result = await this.prisma.$queryRaw`SELECT version()`;

      return {
        status: 'success',
        message: 'PostgreSQL connected successfully!',
        database: result,
      };
    } catch (error: any) {
      console.error('DATABASE ERROR DETAILS:', error);

      return {
        status: 'error',
        name: error?.name,
        code: error?.code,
        message: error?.message,
        meta: error?.meta,
        stack: error?.stack,
        cause: error?.cause,
      };
    }
  }
}