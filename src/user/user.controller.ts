import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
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
import { CreateAddressDto } from './dto/create-address.dto.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { UserService } from './user.service.js';

@ApiTags('Users')
@ApiBearerAuth()
@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
export class UserController {
  constructor(private readonly userService: UserService) {}

  // ==========================================
  // SELF-SERVICE ROUTES (Authenticated Customers & Staff)
  // ==========================================

  @Get('me')
  @ApiOperation({ summary: 'Get my own profile and saved shipping addresses' })
  getMe(@Req() req: Request & { user: AuthenticatedUser }) {
    return this.userService.findOne(req.user.id);
  }

  @Patch('me')
  @ApiOperation({ summary: 'Update my own profile details (role immutable)' })
  updateMe(
    @Req() req: Request & { user: AuthenticatedUser },
    @Body() dto: UpdateProfileDto,
  ) {
    return this.userService.updateProfile(req.user.id, dto);
  }

  @Get('me/addresses')
  @ApiOperation({ summary: 'List my saved shipping addresses' })
  getMyAddresses(@Req() req: Request & { user: AuthenticatedUser }) {
    return this.userService.listAddresses(req.user.id);
  }

  @Post('me/addresses')
  @ApiOperation({ summary: 'Add a new shipping address to my account' })
  addMyAddress(
    @Req() req: Request & { user: AuthenticatedUser },
    @Body() dto: CreateAddressDto,
  ) {
    return this.userService.addAddress(req.user.id, dto);
  }

  @Delete('me/addresses/:addressId')
  @ApiOperation({ summary: 'Delete one of my saved shipping addresses' })
  removeMyAddress(
    @Req() req: Request & { user: AuthenticatedUser },
    @Param('addressId', ParseIntPipe) addressId: number,
  ) {
    return this.userService.removeAddress(req.user.id, addressId);
  }

  // ==========================================
  // ADMINISTRATIVE ROUTES (ADMIN only)
  // ==========================================

  @Post()
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Create a staff or user account with a specific role (ADMIN only)' })
  create(@Body() dto: CreateUserDto) {
    return this.userService.create(dto);
  }

  @Get()
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'List all users without exposing password hashes (ADMIN only)' })
  findAll() {
    return this.userService.findAll();
  }

  @Get(':id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Get a user by ID (ADMIN only)' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.userService.findOne(id);
  }

  @Put(':id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Update any user account or role (ADMIN only)' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUserDto,
  ) {
    return this.userService.update(id, dto);
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Delete a user account (ADMIN only)' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.userService.remove(id);
  }
}
