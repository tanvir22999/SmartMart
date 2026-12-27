import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Req,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard.js';
import { RateLimit } from '../auth/rate-limit.decorator.js';
import { CreateUploadDto } from './dto/create-upload.dto.js';
import { UploadsService } from './uploads.service.js';

type SignedInRequest = Request & { user: { id: string } };

@Controller('uploads')
@UseGuards(AuthGuard)
@RateLimit('USER_WRITE')
export class UploadsController {
  constructor(private readonly uploads: UploadsService) {}

  @Post()
  create(@Req() request: SignedInRequest, @Body() dto: CreateUploadDto) {
    return this.uploads.create(request.user.id, dto);
  }

  /** Raw file bytes. Send the file's own Content-Type, not JSON or a form. */
  @Put(':id/content')
  receive(
    @Req() request: SignedInRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.uploads.receive(request.user.id, id, request);
  }
}

@Controller('files')
@RateLimit('PUBLIC_READ')
export class FilesController {
  constructor(private readonly uploads: UploadsService) {}

  @Get('listing-media/:mediaId')
  @Header('Cache-Control', 'public, max-age=60, must-revalidate')
  @Header('X-Content-Type-Options', 'nosniff')
  async readListingMedia(@Param('mediaId', ParseUUIDPipe) mediaId: string) {
    const file = await this.uploads.readPublicListingMedia(mediaId);
    return new StreamableFile(file.data, { type: file.mime, disposition: 'inline' });
  }

  @Get('avatar/:token')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  async readAvatar(@Param('token') token: string) {
    const file = await this.uploads.readAvatarByLink(token);
    return new StreamableFile(file.data, { type: file.mime, disposition: 'inline' });
  }

  @Get(':token')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  async read(@Param('token') token: string, @Req() request: Request) {
    const file = await this.uploads.readByLink(token, request.ip);
    return new StreamableFile(file.data, {
      type: file.mime,
      disposition: 'attachment',
    });
  }
}
