import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { PaymentMethod } from '../../generated/prisma/enums.js';

export class CheckoutOrderDto {
  @ApiPropertyOptional({
    example: 1,
    description:
      'Saved CustomerAddress ID to ship to (falls back to default address or explicit shippingAddress)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'addressId must be an integer' })
  @Min(1, { message: 'addressId must be a positive integer' })
  addressId?: number;

  @ApiPropertyOptional({
    example: '742 Evergreen Terrace, Apt 2',
    description: 'Explicit delivery address if not selecting a saved addressId',
  })
  @IsOptional()
  @IsString({ message: 'shippingAddress must be a string' })
  shippingAddress?: string;

  @ApiPropertyOptional({
    example: 'Blue door next to the bakery',
    description: 'Delivery landmark or reference for the third-party courier',
  })
  @IsOptional()
  @IsString({ message: 'addressReference must be a string' })
  addressReference?: string;

  @ApiPropertyOptional({
    example: '+15551234567',
    description: 'Recipient phone number for courier delivery coordination',
  })
  @IsOptional()
  @IsString({ message: 'customerPhone must be a string' })
  customerPhone?: string;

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
    example: 'Call upon arrival; customer pays Uber/Yango courier directly for delivery',
  })
  @IsOptional()
  @IsString({ message: 'notes must be a string' })
  notes?: string;
}
