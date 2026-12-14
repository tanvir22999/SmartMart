import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { AuthGuard } from './auth.guard.js';
import { RolesGuard } from './roles.guard.js';
import { LoginAttemptService } from './login-attempt.service.js';

@Module({
  imports: [JwtModule.register({})],
  controllers: [AuthController],
  providers: [
    AuthService,
    AuthGuard,
    RolesGuard,
    LoginAttemptService,
  ],
  exports: [
    AuthGuard,
    RolesGuard,
    JwtModule,
    LoginAttemptService,
  ],
})
export class AuthModule {}
