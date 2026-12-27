import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service.js';
import { RateLimit } from './auth/rate-limit.decorator.js';

@Controller()
@RateLimit('EXEMPT')
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Get('health/database')
  checkDatabase() {
    return this.appService.checkDatabase();
  }
}