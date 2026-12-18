import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller.js';
import { AdminService } from './admin.service.js';
import { AuthModule } from '../auth/auth.module.js';
import { UploadsModule } from '../uploads/uploads.module.js';
import { AdminVerificationsController } from './admin-verifications.controller.js';
import { AdminVerificationsService } from './admin-verifications.service.js';
import { AdminCatalogueController } from './admin-catalogue.controller.js';
import { AdminCatalogueService } from './admin-catalogue.service.js';
import { AdminMfaController } from './admin-mfa.controller.js';
import { AdminAuthController } from './admin-auth.controller.js';
import { AdminMfaService } from './admin-mfa.service.js';
import { AdminMfaGuard } from './admin-mfa.guard.js';

@Module({
  imports: [AuthModule, UploadsModule],
  controllers: [AdminController, AdminVerificationsController, AdminCatalogueController, AdminMfaController, AdminAuthController],
  providers: [AdminService, AdminVerificationsService, AdminCatalogueService, AdminMfaService, AdminMfaGuard],
})
export class AdminModule {}
