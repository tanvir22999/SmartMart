import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { UploadsModule } from '../uploads/uploads.module.js';
import { CustomerController } from './customer.controller.js';
import { CustomerAddressesController } from './customer-addresses.controller.js';
import { CustomerService } from './customer.service.js';

@Module({
  imports: [AuthModule, UploadsModule],
  controllers: [CustomerController, CustomerAddressesController],
  providers: [CustomerService],
})
export class CustomerModule {}
