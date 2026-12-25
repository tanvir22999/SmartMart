import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { LocalDiskStorage } from '../storage/local-disk.storage.js';
import { SupabaseStorage } from '../storage/supabase.storage.js';
import { StorageProvider } from '../storage/storage.provider.js';
import { FilesController, UploadsController } from './uploads.controller.js';
import { UploadsService } from './uploads.service.js';

@Module({
  imports: [AuthModule],
  controllers: [UploadsController, FilesController],
  providers: [
    UploadsService,
    { provide: StorageProvider, useFactory: () => (process.env.NODE_ENV === 'production' ? new SupabaseStorage() : new LocalDiskStorage()) },
  ],
  exports: [UploadsService],
})
export class UploadsModule {}
