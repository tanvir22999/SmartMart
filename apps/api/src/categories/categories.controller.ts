import { Controller, Get, Query } from '@nestjs/common';
import { CategoriesService } from './categories.service.js';
import { RateLimit } from '../auth/rate-limit.decorator.js';

@Controller('categories')
@RateLimit('PUBLIC_READ')
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Get()
  list(@Query('lang') lang?: string) {
    return this.categories.tree(lang === 'en' ? 'en' : 'bn');
  }
}
