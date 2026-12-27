import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { RateLimit } from '../auth/rate-limit.decorator.js';
import { CompareDto, OffersQueryDto } from './dto/offers.dto.js';
import { SearchProductsDto } from './dto/search-products.dto.js';
import { NearbyShopsDto } from './dto/nearby-shops.dto.js';
import { PublicCatalogueService } from './public-catalogue.service.js';

/** No sign-in needed; only public listings are visible. */
@Controller()
@RateLimit('PUBLIC_READ')
export class PublicCatalogueController {
  constructor(private readonly catalogue: PublicCatalogueService) {}

  @Get('search/products')
  search(@Query() query: SearchProductsDto) {
    return this.catalogue.search(query);
  }

  @Get('shops/nearby')
  nearbyShops(@Query() query: NearbyShopsDto) {
    return this.catalogue.nearbyShops(query);
  }

  @Get('shops/:slug')
  shop(@Param('slug') slug: string) {
    return this.catalogue.shopDetails(slug);
  }

  @Get('brands')
  brands(@Query('q') q?: string) {
    return this.catalogue.brands(q?.slice(0, 80));
  }

  @Get('products/:id')
  product(@Param('id', ParseUUIDPipe) id: string) {
    return this.catalogue.product(id);
  }

  @Get('products/:id/offers')
  offers(@Param('id', ParseUUIDPipe) id: string, @Query() query: OffersQueryDto) {
    return this.catalogue.offers(id, query);
  }

  @Post('compare')
  @HttpCode(HttpStatus.OK)
  compare(@Body() dto: CompareDto) {
    return this.catalogue.compare(dto);
  }
}
