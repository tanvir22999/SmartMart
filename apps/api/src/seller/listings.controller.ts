import {
  Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CatalogMatchDto, CreateListingDto, ListingQueryDto, ListingStatusDto, UpdateListingDto } from './dto/listing.dto.js';
import { ListingsService } from './listings.service.js';
import { AddListingImageDto, AddListingVideoLinkDto, ReorderListingImagesDto } from './dto/listing-media.dto.js';
import { UpdateListingMediaDto } from './dto/update-listing-media.dto.js';
import { RateLimit } from '../auth/rate-limit.decorator.js';

type SignedInRequest = Request & { user: { id: string } };

@Controller('seller')
@UseGuards(AuthGuard, RolesGuard)
@Roles('BUSINESS')
export class ListingsController {
  constructor(private readonly listings: ListingsService) {}

  @Get('catalog/match')
  @RateLimit('PROTECTED_GET')
  match(@Query() query: CatalogMatchDto) {
    return this.listings.match(query);
  }

  @Get('listings')
  @RateLimit('PROTECTED_GET')
  list(@Req() req: SignedInRequest, @Query() query: ListingQueryDto) {
    return this.listings.list(req.user.id, query);
  }

  @Post('listings')
  @RateLimit('USER_WRITE')
  create(@Req() req: SignedInRequest, @Body() dto: CreateListingDto) {
    return this.listings.create(req.user.id, dto);
  }

  @Post('listings/:id/media/images')
  @RateLimit('USER_WRITE')
  addImage(
    @Req() req: SignedInRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddListingImageDto,
  ) {
    return this.listings.addImage(req.user.id, id, dto, req.ip);
  }

  @Patch('listings/:id/media/order')
  @RateLimit('USER_WRITE')
  reorderImages(
    @Req() req: SignedInRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReorderListingImagesDto,
  ) {
    return this.listings.reorderImages(req.user.id, id, dto, req.ip);
  }

  @Post('listings/:id/media/video-link')
  @RateLimit('USER_WRITE')
  addVideoLink(
    @Req() req: SignedInRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddListingVideoLinkDto,
  ) {
    return this.listings.addVideoLink(req.user.id, id, dto, req.ip);
  }

  @Patch('listings/:id/media/:mediaId')
  @RateLimit('USER_WRITE')
  updateMediaAltText(
    @Req() req: SignedInRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('mediaId', ParseUUIDPipe) mediaId: string,
    @Body() dto: UpdateListingMediaDto,
  ) {
    return this.listings.updateMediaAltText(req.user.id, id, mediaId, dto.altText, req.ip);
  }

  @Delete('listings/:id/media/:mediaId')
  @RateLimit('USER_WRITE')
  removeMedia(
    @Req() req: SignedInRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('mediaId', ParseUUIDPipe) mediaId: string,
  ) {
    return this.listings.removeMedia(req.user.id, id, mediaId, req.ip);
  }

  @Get('listings/:id')
  @RateLimit('PROTECTED_GET')
  one(@Req() req: SignedInRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.listings.view(req.user.id, id);
  }

  @Patch('listings/:id')
  @RateLimit('USER_WRITE')
  update(@Req() req: SignedInRequest, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateListingDto) {
    return this.listings.update(req.user.id, id, dto);
  }

  @Post('listings/:id/status')
  @RateLimit('USER_WRITE')
  @HttpCode(HttpStatus.OK)
  status(@Req() req: SignedInRequest, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ListingStatusDto) {
    return this.listings.setActive(req.user.id, id, dto.active);
  }

  @Delete('listings/:id')
  @RateLimit('USER_WRITE')
  @HttpCode(HttpStatus.NO_CONTENT)
  archive(@Req() req: SignedInRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.listings.archive(req.user.id, id);
  }
}
