import { Module } from '@nestjs/common';
import { PosSalesController } from './pos-sales.controller.js';
import { PosSalesService } from './pos-sales.service.js';

@Module({
  controllers: [PosSalesController],
  providers: [PosSalesService],
  exports: [PosSalesService],
})
export class PosSalesModule {}
