import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  Min,
  ValidateNested,
} from 'class-validator';
import { PaymentMethod } from '../../generated/prisma/enums.js';

export class PosSaleItemInputDto {
  @ApiProperty({ example: 1 })
  @Type(() => Number)
  @IsInt({ message: 'productId must be an integer' })
  @Min(1, { message: 'productId must be a positive integer' })
  productId: number;

  @ApiProperty({ example: 2 })
  @Type(() => Number)
  @IsInt({ message: 'quantity must be an integer' })
  @Min(1, { message: 'quantity must be at least 1' })
  quantity: number;
}

export class CreatePosSaleDto {
  @ApiProperty({ enum: PaymentMethod, example: PaymentMethod.CASH })
  @IsEnum(PaymentMethod, {
    message: 'paymentMethod must be CASH, CARD, or TRANSFER_QR',
  })
  paymentMethod: PaymentMethod;

  @ApiProperty({
    type: [PosSaleItemInputDto],
    description: 'Line items to purchase at the physical counter',
  })
  @IsArray({ message: 'items must be an array' })
  @ArrayMinSize(1, { message: 'At least one item is required to process a sale' })
  @ValidateNested({ each: true })
  @Type(() => PosSaleItemInputDto)
  items: PosSaleItemInputDto[];
}
