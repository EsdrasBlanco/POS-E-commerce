import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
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
import { CashSessionsService } from './cash-sessions.service.js';
import { CloseCashSessionDto } from './dto/close-cash-session.dto.js';
import { OpenCashSessionDto } from './dto/open-cash-session.dto.js';

@ApiTags('Cash Sessions')
@ApiBearerAuth()
@Controller('cash-sessions')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CashSessionsController {
  constructor(private readonly cashSessionsService: CashSessionsService) {}

  @Post('open')
  @Roles(Role.ADMIN, Role.CASHIER)
  @ApiOperation({
    summary: 'Open a new physical cash register session with an initial cash float',
  })
  openSession(
    @Body() dto: OpenCashSessionDto,
    @Req() req: Request & { user: AuthenticatedUser },
  ) {
    return this.cashSessionsService.openSession(dto, req.user.id);
  }

  @Get('current')
  @Roles(Role.ADMIN, Role.CASHIER)
  @ApiOperation({
    summary: 'Get the currently open cash register session and live payment totals',
  })
  getCurrentSession() {
    return this.cashSessionsService.getCurrentSession();
  }

  @Get()
  @Roles(Role.ADMIN)
  @ApiOperation({
    summary: 'List all historical and active cash register sessions (ADMIN only)',
  })
  findAll() {
    return this.cashSessionsService.findAll();
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.CASHIER)
  @ApiOperation({
    summary: 'Get detailed reconciliation breakdown for a cash register session',
  })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.cashSessionsService.findOne(id);
  }

  @Post(':id/close')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.ADMIN, Role.CASHIER)
  @ApiOperation({
    summary:
      'Close an open cash session and reconcile physical cash counted vs expected drawer cash',
  })
  closeSession(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CloseCashSessionDto,
    @Req() req: Request & { user: AuthenticatedUser },
  ) {
    return this.cashSessionsService.closeSession(id, dto, req.user.id);
  }
}
