import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller.js';
import { AdminService } from './admin.service.js';
import { AuthModule } from '../auth/auth.module.js';
import { UploadsModule } from '../uploads/uploads.module.js';
import { AdminVerificationsController } from './admin-verifications.controller.js';
import { AdminVerificationsService } from './admin-verifications.service.js';

@Module({
  imports: [AuthModule, UploadsModule],
  controllers: [AdminController, AdminVerificationsController],
  providers: [AdminService, AdminVerificationsService],
})
export class AdminModule {}
