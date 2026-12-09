import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { Roles } from '../auth/decorators/roles.decorator.js';
import {
  JwtAuthGuard,
  type AuthenticatedUser,
} from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Role } from '../generated/prisma/enums.js';
import { CreatePosSaleDto } from './dto/create-pos-sale.dto.js';
import { PosSaleQueryDto } from './dto/pos-sale-query.dto.js';
import { PosSalesService } from './pos-sales.service.js';

@ApiTags('POS Sales')
@ApiBearerAuth()
@Controller('pos-sales')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN, Role.CASHIER)
export class PosSalesController {
  constructor(private readonly posSalesService: PosSalesService) {}

  @Post()
  @ApiOperation({
    summary:
      'Process an in-store counter sale, deduct stock atomically, and issue a POS receipt',
  })
  createSale(
    @Body() dto: CreatePosSaleDto,
    @Req() req: Request & { user: AuthenticatedUser },
  ) {
    return this.posSalesService.createSale(dto, req.user.id);
  }

  @Get()
  @ApiOperation({
    summary: 'List POS counter sales (optionally filtered by cashSessionId)',
  })
  findAll(@Query() query: PosSaleQueryDto) {
    return this.posSalesService.findAll(query);
  }

  @Get('receipt/:receiptNumber')
  @ApiOperation({ summary: 'Look up a POS receipt by its unique receiptNumber' })
  findByReceiptNumber(@Param('receiptNumber') receiptNumber: string) {
    return this.posSalesService.findByReceiptNumber(receiptNumber);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a POS sale receipt by ID' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.posSalesService.findOne(id);
  }
}
