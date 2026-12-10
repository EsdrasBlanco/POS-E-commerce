import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  OrderChannel,
  PaymentMethod,
} from '../../generated/prisma/enums.js';

export class ManualOrderItemInputDto {
  @ApiProperty({ example: 1 })
  @Type(() => Number)
  @IsInt({ message: 'productId must be an integer' })
  @Min(1, { message: 'productId must be a positive integer' })
  productId: number;

  @ApiProperty({ example: 1 })
  @Type(() => Number)
  @IsInt({ message: 'quantity must be an integer' })
  @Min(1, { message: 'quantity must be at least 1' })
  quantity: number;
}

export class CreateManualOrderDto {
  @ApiPropertyOptional({
    enum: [OrderChannel.SOCIAL_MEDIA, OrderChannel.IN_PERSON],
    example: OrderChannel.SOCIAL_MEDIA,
    default: OrderChannel.SOCIAL_MEDIA,
  })
  @IsOptional()
  @IsIn([OrderChannel.SOCIAL_MEDIA, OrderChannel.IN_PERSON], {
    message: 'channel must be SOCIAL_MEDIA or IN_PERSON',
  })
  channel?: typeof OrderChannel.SOCIAL_MEDIA | typeof OrderChannel.IN_PERSON;

  @ApiPropertyOptional({
    enum: PaymentMethod,
    example: PaymentMethod.TRANSFER_QR,
  })
  @IsOptional()
  @IsEnum(PaymentMethod, {
    message: 'paymentMethod must be CASH, CARD, or TRANSFER_QR',
  })
  paymentMethod?: PaymentMethod;

  @ApiPropertyOptional({
    example: 3,
    description: 'Optional registered customer userId (leave empty for external social media buyers)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'userId must be an integer' })
  @Min(1, { message: 'userId must be a positive integer' })
  userId?: number;

  @ApiProperty({ example: 'Carlos Ruiz (Facebook Marketplace)' })
  @IsString({ message: 'customerName must be a string' })
  @IsNotEmpty({ message: 'customerName is required' })
  customerName: string;

  @ApiProperty({ example: '+15559998877' })
  @IsString({ message: 'customerPhone must be a string' })
  @IsNotEmpty({ message: 'customerPhone is required' })
  customerPhone: string;

  @ApiProperty({ example: '450 Oak Avenue, North District' })
  @IsString({ message: 'shippingAddress must be a string' })
  @IsNotEmpty({ message: 'shippingAddress is required' })
  shippingAddress: string;

  @ApiPropertyOptional({ example: 'Corner pharmacy building, 2nd floor' })
  @IsOptional()
  @IsString({ message: 'addressReference must be a string' })
  addressReference?: string;

  @ApiPropertyOptional({ example: 'Closed via Facebook Marketplace DM' })
  @IsOptional()
  @IsString({ message: 'notes must be a string' })
  notes?: string;

  @ApiProperty({
    type: [ManualOrderItemInputDto],
    description: 'Products included in the order (total strictly reflects product prices only)',
  })
  @IsArray({ message: 'items must be an array' })
  @ArrayMinSize(1, { message: 'At least one order item is required' })
  @ValidateNested({ each: true })
  @Type(() => ManualOrderItemInputDto)
  items: ManualOrderItemInputDto[];
}
