import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { CategoriesService } from './categories.service.js';

@Controller('categories')
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Get()
  list(@Query('lang') lang?: string) {
    return this.categories.tree(lang === 'en' ? 'en' : 'bn');
  }

  @Get(':id/attributes')
  attributes(@Param('id', ParseUUIDPipe) id: string) {
    return this.categories.attributes(id);
  }
}
