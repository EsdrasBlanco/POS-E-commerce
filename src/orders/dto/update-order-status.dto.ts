import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { OrderStatus } from '../../generated/prisma/enums.js';

export class UpdateOrderStatusDto {
  @ApiProperty({
    enum: OrderStatus,
    example: OrderStatus.IN_TRANSIT,
    description:
      'Lifecycle transition: PENDING -> PAID -> IN_TRANSIT -> DELIVERED, or CANCELLED (restores stock)',
  })
  @IsEnum(OrderStatus, {
    message:
      'status must be PENDING, PAID, IN_TRANSIT, DELIVERED, or CANCELLED',
  })
  status: OrderStatus;

  @ApiPropertyOptional({ example: 'Dispatched via Yango courier' })
  @IsOptional()
  @IsString({ message: 'notes must be a string' })
  notes?: string;
}
