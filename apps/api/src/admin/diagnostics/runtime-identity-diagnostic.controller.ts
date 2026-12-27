// TEMPORARY: see runtime-identity-diagnostic.service.ts.
import { Controller, HttpCode, HttpStatus, Post, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthGuard } from '../../auth/auth.guard.js';
import { RolesGuard } from '../../auth/roles.guard.js';
import { Roles } from '../../auth/decorators/roles.decorator.js';
import { RuntimeIdentityDiagnosticService } from './runtime-identity-diagnostic.service.js';

type AdminRequest = Request & { user?: { id: string } };

@Controller('admin/diagnostics')
@UseGuards(AuthGuard, RolesGuard)
@Roles('ADMIN')
export class RuntimeIdentityDiagnosticController {
  constructor(private readonly diagnostic: RuntimeIdentityDiagnosticService) {}

  // POST only; accepts no body, query or path input.
  @Post('runtime-identity')
  @HttpCode(HttpStatus.OK)
  run(@Req() request: AdminRequest, @Res({ passthrough: true }) response: Response) {
    response.setHeader('Cache-Control', 'no-store');
    return this.diagnostic.run(request.user?.id ?? 'unknown');
  }
}
