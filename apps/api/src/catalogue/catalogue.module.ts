import { Module } from '@nestjs/common';
import { PublicCatalogueController } from './public-catalogue.controller.js';
import { PublicCatalogueService } from './public-catalogue.service.js';

@Module({
  controllers: [PublicCatalogueController],
  providers: [PublicCatalogueService],
})
export class CatalogueModule {}
