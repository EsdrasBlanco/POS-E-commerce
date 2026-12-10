import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { OrderChannel, OrderStatus } from '../../generated/prisma/enums.js';

export class OrderQueryDto {
  @ApiPropertyOptional({ enum: OrderStatus })
  @IsOptional()
  @IsEnum(OrderStatus, {
    message:
      'status must be PENDING, PAID, IN_TRANSIT, DELIVERED, or CANCELLED',
  })
  status?: OrderStatus;

  @ApiPropertyOptional({ enum: OrderChannel })
  @IsOptional()
  @IsEnum(OrderChannel, {
    message: 'channel must be WEB, SOCIAL_MEDIA, or IN_PERSON',
  })
  channel?: OrderChannel;
}
