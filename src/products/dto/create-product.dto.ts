import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class CreateProductDto {
  @ApiProperty({ example: 'ELEC-001' })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString({ message: 'SKU must be a string' })
  @IsNotEmpty({ message: 'SKU is required' })
  sku: string;

  @ApiProperty({ example: 'Wireless Bluetooth Headphones' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'Product name must be a string' })
  @IsNotEmpty({ message: 'Product name is required' })
  name: string;

  @ApiPropertyOptional({
    example: 'Over-ear headphones with active noise cancellation and 30h battery',
  })
  @IsOptional()
  @IsString({ message: 'Description must be a string' })
  description?: string;

  @ApiPropertyOptional({ example: 'https://images.example.com/headphones.jpg' })
  @IsOptional()
  @IsString({ message: 'Image URL must be a string' })
  imageUrl?: string;

  @ApiProperty({ example: 25.5, description: 'Acquisition cost price' })
  @Type(() => Number)
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'costPrice must be a valid number with up to 2 decimal places' },
  )
  @Min(0, { message: 'costPrice cannot be negative' })
  costPrice: number;

  @ApiProperty({ example: 49.99, description: 'Public retail sale price' })
  @Type(() => Number)
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'salePrice must be a valid number with up to 2 decimal places' },
  )
  @Min(0.01, { message: 'salePrice must be greater than zero' })
  salePrice: number;

  @ApiPropertyOptional({
    example: 20,
    default: 0,
    description: 'Initial stock quantity (automatically logged in Kardex if > 0)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Initial stock must be an integer' })
  @Min(0, { message: 'Initial stock cannot be negative' })
  stock?: number;

  @ApiProperty({ example: 1 })
  @Type(() => Number)
  @IsInt({ message: 'categoryId must be an integer' })
  @Min(1, { message: 'categoryId must be a positive integer' })
  categoryId: number;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean({ message: 'isActive must be a boolean value' })
  isActive?: boolean;
}
