import {
  Controller,
  Get,
  UseGuards,
  HttpCode,
  HttpStatus,
  Query,
  Patch,
  Param,
  Body,
  Req,
  ParseUUIDPipe,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { AdminService } from './admin.service.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { AdminMfaGuard } from './admin-mfa.guard.js';
import { AdminDashboardQueryDto } from './dto/admin-dashboard.dto.js';
import { AdminUsersQueryDto, AdminUserStatusDto } from './dto/admin-users.dto.js';
import { AdminAuditQueryDto } from './dto/admin-audit.dto.js';
import { AdminCustomerActivityQueryDto } from './dto/admin-customer-activity.dto.js';
import type { Request } from 'express';
import { RateLimit } from '../auth/rate-limit.decorator.js';
type AdminRequest = Request & { user: { id: string } };

@Controller('admin')
@UseGuards(AuthGuard, RolesGuard, AdminMfaGuard)
@Roles('ADMIN')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('dashboard')
  @RateLimit('PROTECTED_GET')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
  getDashboard(@Query() query: AdminDashboardQueryDto) {
    return this.adminService.getDashboard(query);
  }

  @Get('users')
  @RateLimit('PROTECTED_GET')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
  getUsers(@Query() query: AdminUsersQueryDto) {
    return this.adminService.getUsers(query);
  }

  @Get('audit-logs')
  @RateLimit('PROTECTED_GET')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
  getAuditLogs(@Query() query: AdminAuditQueryDto) {
    return this.adminService.getAuditLogs(query);
  }


  @Get('customers/:customerId')
  @RateLimit('PROTECTED_GET')
  @HttpCode(HttpStatus.OK)
  getCustomerDetail(
    @Req() request: AdminRequest,
    @Param('customerId', ParseUUIDPipe) customerId: string,
  ) {
    return this.adminService.getCustomerDetail(request.user.id, customerId, request.ip);
  }

  @Get('customers/:customerId/activity')
  @RateLimit('PROTECTED_GET')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
  getCustomerActivity(
    @Param('customerId', ParseUUIDPipe) customerId: string,
    @Query() query: AdminCustomerActivityQueryDto,
  ) {
    return this.adminService.getCustomerActivity(customerId, query);
  }

  @Patch('users/:userId/status')
  @RateLimit('USER_WRITE')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
  changeUserStatus(
    @Req() request: AdminRequest,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: AdminUserStatusDto,
  ) {
    return this.adminService.changeUserStatus(request.user.id, userId, dto.status, dto.reason, request.ip);
  }
}
