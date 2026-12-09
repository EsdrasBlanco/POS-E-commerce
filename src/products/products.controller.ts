import {
  Body,
  Controller,
  Delete,
  Get,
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
import { AdjustStockDto } from './dto/adjust-stock.dto.js';
import { CreateProductDto } from './dto/create-product.dto.js';
import { ProductQueryDto } from './dto/product-query.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';
import { ProductsService } from './products.service.js';

@ApiTags('Products')
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  // ==========================================
  // PUBLIC E-COMMERCE STOREFRONT ROUTES
  // (Only active products with stock > 0, costPrice hidden)
  // ==========================================

  @Get()
  @ApiOperation({
    summary:
      'List available products for the online store (hides costPrice and stock = 0 items)',
  })
  findPublicCatalog(@Query() query: ProductQueryDto) {
    return this.productsService.findPublicCatalog(query);
  }

  // ==========================================
  // INTERNAL STAFF & POS INVENTORY ROUTES
  // (Declared before :id to avoid route shadowing)
  // ==========================================

  @Get('inventory')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.CASHIER)
  @ApiBearerAuth()
  @ApiOperation({
    summary:
      'List full centralized inventory including out-of-stock items and SKU search (Staff)',
  })
  findStaffInventory(@Query() query: ProductQueryDto) {
    return this.productsService.findStaffInventory(query);
  }

  @Get('inventory/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.CASHIER)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Get full product details including costPrice and zero-stock status (Staff)',
  })
  findStaffOne(@Param('id', ParseIntPipe) id: number) {
    return this.productsService.findStaffOne(id);
  }

  @Get(':id/movements')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Get inventory ledger (Kardex) movement history for a product (ADMIN only)',
  })
  getMovements(@Param('id', ParseIntPipe) id: number) {
    return this.productsService.getMovements(id);
  }

  @Get(':id')
  @ApiOperation({
    summary:
      'Get public product details by ID (returns 404 if inactive or stock = 0)',
  })
  findPublicOne(@Param('id', ParseIntPipe) id: number) {
    return this.productsService.findPublicOne(id);
  }

  // ==========================================
  // CATALOG & STOCK MANAGEMENT (ADMIN only)
  // ==========================================

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Create a new product and log initial stock in Kardex (ADMIN only)',
  })
  create(
    @Body() dto: CreateProductDto,
    @Req() req: Request & { user: AuthenticatedUser },
  ) {
    return this.productsService.create(dto, req.user.id);
  }

  @Post(':id/stock')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Restock or adjust product inventory transactionally with Kardex audit (ADMIN only)',
  })
  adjustStock(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AdjustStockDto,
    @Req() req: Request & { user: AuthenticatedUser },
  ) {
    return this.productsService.adjustStock(id, dto, req.user.id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Update product metadata and prices (stock changes require POST /:id/stock)',
  })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateProductDto,
  ) {
    return this.productsService.update(id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Soft-deactivate a product to preserve historical sales receipts (ADMIN only)',
  })
  deactivate(@Param('id', ParseIntPipe) id: number) {
    return this.productsService.deactivate(id);
  }
}
