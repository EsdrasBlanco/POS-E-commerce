import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import {
  JwtAuthGuard,
  type AuthenticatedUser,
} from '../auth/guards/jwt-auth.guard.js';
import { CartService } from './cart.service.js';
import { AddCartItemDto } from './dto/add-cart-item.dto.js';
import { UpdateCartItemDto } from './dto/update-cart-item.dto.js';

@ApiTags('Shopping Cart')
@ApiBearerAuth()
@Controller('cart')
@UseGuards(JwtAuthGuard)
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get()
  @ApiOperation({
    summary: 'Get my current e-commerce shopping cart and product subtotal',
  })
  getMyCart(@Req() req: Request & { user: AuthenticatedUser }) {
    return this.cartService.getCart(req.user.id);
  }

  @Post('items')
  @ApiOperation({
    summary: 'Add an in-stock product to my cart (blocks stock = 0 items)',
  })
  addItem(
    @Req() req: Request & { user: AuthenticatedUser },
    @Body() dto: AddCartItemDto,
  ) {
    return this.cartService.addItem(req.user.id, dto);
  }

  @Patch('items/:productId')
  @ApiOperation({
    summary: 'Update the quantity of a product inside my shopping cart',
  })
  updateItemQuantity(
    @Req() req: Request & { user: AuthenticatedUser },
    @Param('productId', ParseIntPipe) productId: number,
    @Body() dto: UpdateCartItemDto,
  ) {
    return this.cartService.updateItemQuantity(req.user.id, productId, dto);
  }

  @Delete('items/:productId')
  @ApiOperation({ summary: 'Remove a specific product from my shopping cart' })
  removeItem(
    @Req() req: Request & { user: AuthenticatedUser },
    @Param('productId', ParseIntPipe) productId: number,
  ) {
    return this.cartService.removeItem(req.user.id, productId);
  }

  @Delete()
  @ApiOperation({ summary: 'Empty all items from my shopping cart' })
  clearCart(@Req() req: Request & { user: AuthenticatedUser }) {
    return this.cartService.clearCart(req.user.id);
  }
}
