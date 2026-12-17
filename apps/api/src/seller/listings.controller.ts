import {
  Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CatalogMatchDto, CreateListingDto, ListingQueryDto, ListingStatusDto, UpdateListingDto } from './dto/listing.dto.js';
import { ListingsService } from './listings.service.js';

type SignedInRequest = Request & { user: { id: string } };

@Controller('seller')
@UseGuards(AuthGuard, RolesGuard)
@Roles('BUSINESS')
export class ListingsController {
  constructor(private readonly listings: ListingsService) {}

  @Get('catalog/match')
  match(@Query() query: CatalogMatchDto) {
    return this.listings.match(query);
  }

  @Get('listings')
  list(@Req() req: SignedInRequest, @Query() query: ListingQueryDto) {
    return this.listings.list(req.user.id, query);
  }

  @Post('listings')
  create(@Req() req: SignedInRequest, @Body() dto: CreateListingDto) {
    return this.listings.create(req.user.id, dto);
  }

  @Get('listings/:id')
  one(@Req() req: SignedInRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.listings.view(req.user.id, id);
  }

  @Patch('listings/:id')
  update(@Req() req: SignedInRequest, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateListingDto) {
    return this.listings.update(req.user.id, id, dto);
  }

  @Post('listings/:id/status')
  @HttpCode(HttpStatus.OK)
  status(@Req() req: SignedInRequest, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ListingStatusDto) {
    return this.listings.setActive(req.user.id, id, dto.active);
  }

  @Delete('listings/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  archive(@Req() req: SignedInRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.listings.archive(req.user.id, id);
  }
}
