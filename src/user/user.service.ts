import { Injectable, NotFoundException } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { Role } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateAddressDto } from './dto/create-address.dto.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';

@Injectable()
export class UserService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateUserDto) {
    const passwordHash = await bcrypt.hash(dto.password, 10);
    return this.prisma.user.create({
      data: {
        name: dto.name,
        email: dto.email,
        password: passwordHash,
        phone: dto.phone,
        role: dto.role ?? Role.CUSTOMER,
        isActive: dto.isActive ?? true,
      },
      omit: { password: true },
    });
  }

  findAll() {
    return this.prisma.user.findMany({
      orderBy: { id: 'asc' },
      omit: { password: true },
    });
  }

  async findOne(id: number) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      omit: { password: true },
      include: { addresses: true },
    });
    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }
    return user;
  }

  findByEmail(email: string) {
    return this.prisma.user.findUnique({
      where: { email },
    });
  }

  async update(id: number, dto: UpdateUserDto) {
    await this.findOne(id);
    const { password, ...rest } = dto;
    const data = {
      ...rest,
      ...(password !== undefined && {
        password: await bcrypt.hash(password, 10),
      }),
    };

    return this.prisma.user.update({
      where: { id },
      data,
      omit: { password: true },
    });
  }

  async updateProfile(userId: number, dto: UpdateProfileDto) {
    await this.findOne(userId);
    const { password, ...rest } = dto;
    const data = {
      ...rest,
      ...(password !== undefined && {
        password: await bcrypt.hash(password, 10),
      }),
    };

    return this.prisma.user.update({
      where: { id: userId },
      data,
      omit: { password: true },
    });
  }

  async remove(id: number) {
    await this.findOne(id);
    return this.prisma.user.delete({
      where: { id },
      omit: { password: true },
    });
  }

  listAddresses(userId: number) {
    return this.prisma.customerAddress.findMany({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { id: 'desc' }],
    });
  }

  async addAddress(userId: number, dto: CreateAddressDto) {
    return this.prisma.$transaction(async (tx) => {
      const existingCount = await tx.customerAddress.count({
        where: { userId },
      });
      const shouldBeDefault = dto.isDefault ?? existingCount === 0;

      if (shouldBeDefault) {
        await tx.customerAddress.updateMany({
          where: { userId, isDefault: true },
          data: { isDefault: false },
        });
      }

      return tx.customerAddress.create({
        data: {
          userId,
          label: dto.label,
          addressLine: dto.addressLine,
          reference: dto.reference,
          city: dto.city,
          isDefault: shouldBeDefault,
        },
      });
    });
  }

  async removeAddress(userId: number, addressId: number) {
    const address = await this.prisma.customerAddress.findFirst({
      where: { id: addressId, userId },
    });
    if (!address) {
      throw new NotFoundException('Address not found for this user');
    }
    return this.prisma.customerAddress.delete({
      where: { id: addressId },
    });
  }
}
