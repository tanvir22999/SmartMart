import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { AdminCatalogueService } from './admin-catalogue.service.js';
import {
  AttributeDefinitionDto, BrandQueryDto, CreateBrandDto, CreateCategoryDto, MergeBrandDto, MoveProductsDto, ProductDecisionDto,
  ProductQueueDto, ReorderCategoriesDto, SetAttributesDto, UpdateAttributeDto, UpdateBrandDto, UpdateCategoryDto,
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

  @Get('brands')
  brands(@Query() query: BrandQueryDto) {
    return this.catalogue.listBrands(query.q);
  }

  @Patch('brands/:id')
  updateBrand(@Req() req: SignedInRequest, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateBrandDto) {
    return this.catalogue.updateBrand(req.user.id, id, dto, req.ip);
  }

  @Post('brands/:id/merge')
  @HttpCode(HttpStatus.OK)
  mergeBrand(@Req() req: SignedInRequest, @Param('id', ParseUUIDPipe) id: string, @Body() dto: MergeBrandDto) {
    return this.catalogue.mergeBrands(req.user.id, id, dto.targetId, req.ip);
  }

  @Get('categories')
  categories() {
    return this.catalogue.listCategories();
  }

  @Post('categories/reorder')
  @HttpCode(HttpStatus.OK)
  reorderCategories(@Req() req: SignedInRequest, @Body() dto: ReorderCategoriesDto) {
    return this.catalogue.reorderCategories(req.user.id, dto, req.ip);
  }

  @Post('categories/:id/move-products')
  @HttpCode(HttpStatus.OK)
  moveProducts(@Req() req: SignedInRequest, @Param('id', ParseUUIDPipe) id: string, @Body() dto: MoveProductsDto) {
    return this.catalogue.moveCategoryProducts(req.user.id, id, dto, req.ip);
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

  @Get('categories/:id/attributes')
  attributes(@Param('id', ParseUUIDPipe) id: string) {
    return this.catalogue.listAttributes(id);
  }

  @Post('categories/:id/attributes')
  createAttribute(@Req() req: SignedInRequest, @Param('id', ParseUUIDPipe) id: string, @Body() dto: AttributeDefinitionDto) {
    return this.catalogue.createAttribute(req.user.id, id, dto, req.ip);
  }

  @Patch('attributes/:id')
  updateAttribute(@Req() req: SignedInRequest, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateAttributeDto) {
    return this.catalogue.updateAttribute(req.user.id, id, dto, req.ip);
  }

  @Delete('attributes/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeAttribute(@Req() req: SignedInRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.catalogue.removeAttribute(req.user.id, id, req.ip);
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
