import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { AdminCatalogueService } from './admin-catalogue.service.js';
import {
  CreateBrandDto, CreateCategoryDto, ProductDecisionDto, ProductQueueDto, SetAttributesDto, UpdateCategoryDto,
} from './dto/catalogue-admin.dto.js';

type SignedInRequest = Request & { user: { id: string } };

@Controller('admin')
@UseGuards(AuthGuard, RolesGuard)
@Roles('ADMIN')
export class AdminCatalogueController {
  constructor(private readonly catalogue: AdminCatalogueService) {}

  @Post('brands')
  createBrand(@Req() req: SignedInRequest, @Body() dto: CreateBrandDto) {
    return this.catalogue.createBrand(req.user.id, dto, req.ip);
  }

  @Get('categories')
  categories() {
    return this.catalogue.listCategories();
  }

  @Post('categories')
  createCategory(@Req() req: SignedInRequest, @Body() dto: CreateCategoryDto) {
    return this.catalogue.createCategory(req.user.id, dto, req.ip);
  }

  @Patch('categories/:id')
  updateCategory(@Req() req: SignedInRequest, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateCategoryDto) {
    return this.catalogue.updateCategory(req.user.id, id, dto, req.ip);
  }

  @Delete('categories/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeCategory(@Req() req: SignedInRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.catalogue.removeCategory(req.user.id, id, req.ip);
  }

  @Put('categories/:id/attributes')
  setAttributes(@Req() req: SignedInRequest, @Param('id', ParseUUIDPipe) id: string, @Body() dto: SetAttributesDto) {
    return this.catalogue.setAttributes(req.user.id, id, dto, req.ip);
  }

  @Get('products')
  products(@Query() query: ProductQueueDto) {
    return this.catalogue.products(query.status);
  }

  @Post('products/:id/decision')
  @HttpCode(HttpStatus.OK)
  decide(@Req() req: SignedInRequest, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ProductDecisionDto) {
    return this.catalogue.decideProduct(req.user.id, id, dto, req.ip);
  }
}
