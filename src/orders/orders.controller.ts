import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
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
import { CheckoutOrderDto } from './dto/checkout-order.dto.js';
import { CreateManualOrderDto } from './dto/create-manual-order.dto.js';
import { OrderQueryDto } from './dto/order-query.dto.js';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto.js';
import { OrdersService } from './orders.service.js';

@ApiTags('Orders & Logistics')
@ApiBearerAuth()
@Controller('orders')
@UseGuards(JwtAuthGuard, RolesGuard)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  // ==========================================
  // CUSTOMER E-COMMERCE CHECKOUT & SELF-SERVICE
  // ==========================================

  @Post('checkout')
  @ApiOperation({
    summary:
      'Confirm e-commerce order from current shopping cart (product-only total, deducts stock atomically)',
  })
  checkout(
    @Req() req: Request & { user: AuthenticatedUser },
    @Body() dto: CheckoutOrderDto,
  ) {
    return this.ordersService.checkoutFromCart(req.user.id, dto);
  }

  @Get('my-orders')
  @ApiOperation({
    summary: 'List orders placed by the currently authenticated customer',
  })
  findMyOrders(@Req() req: Request & { user: AuthenticatedUser }) {
    return this.ordersService.findMyOrders(req.user.id);
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Cancel my own PENDING order and restore reserved stock back to centralized inventory',
  })
  cancelMyPendingOrder(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: Request & { user: AuthenticatedUser },
  ) {
    return this.ordersService.cancelMyPendingOrder(id, req.user.id);
  }

  // ==========================================
  // STAFF LOGISTICS QUEUE & SOCIAL MEDIA ORDERS
  // ==========================================

  @Post('manual')
  @Roles(Role.ADMIN, Role.CASHIER)
  @ApiOperation({
    summary:
      'Manually register an external social media (e.g. Facebook Marketplace) or delivery order (Staff)',
  })
  createManualOrder(
    @Req() req: Request & { user: AuthenticatedUser },
    @Body() dto: CreateManualOrderDto,
  ) {
    return this.ordersService.createManualOrder(req.user.id, dto);
  }

  @Get()
  @Roles(Role.ADMIN, Role.CASHIER)
  @ApiOperation({
    summary:
      'List logistics order queue filtered by fulfillment status or sales channel (Staff)',
  })
  findAllQueue(@Query() query: OrderQueryDto) {
    return this.ordersService.findAllQueue(query);
  }

  @Get('number/:orderNumber')
  @Roles(Role.ADMIN, Role.CASHIER)
  @ApiOperation({
    summary: 'Look up an order in the logistics queue by its orderNumber (Staff)',
  })
  findByOrderNumber(@Param('orderNumber') orderNumber: string) {
    return this.ordersService.findByOrderNumber(orderNumber);
  }

  @Get(':id')
  @ApiOperation({
    summary:
      'Get order details by ID (Staff sees any order; Customers see only their own)',
  })
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: Request & { user: AuthenticatedUser },
  ) {
    return this.ordersService.findOneForActor(id, req.user.id, req.user.role);
  }

  @Patch(':id/status')
  @Roles(Role.ADMIN, Role.CASHIER)
  @ApiOperation({
    summary:
      'Update order fulfillment status (restores stock with Kardex RETURN_CANCEL if set to CANCELLED)',
  })
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateOrderStatusDto,
    @Req() req: Request & { user: AuthenticatedUser },
  ) {
    return this.ordersService.updateStatus(id, dto, req.user.id);
  }
}
