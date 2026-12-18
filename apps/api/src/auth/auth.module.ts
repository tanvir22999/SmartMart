import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { AuthGuard } from './auth.guard.js';
import { RolesGuard } from './roles.guard.js';
import { LoginAttemptService } from './login-attempt.service.js';
import { EmailOtpService } from './email-otp.service.js';
import { PasswordService } from './password.service.js';
import { SessionCleanupService } from './session-cleanup.service.js';

@Module({
  imports: [JwtModule.register({})],
  controllers: [AuthController],
  providers: [
    AuthService,
    PasswordService,
    AuthGuard,
    RolesGuard,
    LoginAttemptService,
    EmailOtpService,
    SessionCleanupService,
  ],
  exports: [
    AuthService,
    AuthGuard,
    RolesGuard,
    JwtModule,
    LoginAttemptService,
    EmailOtpService,
  ],
})
export class AuthModule {}
