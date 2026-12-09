import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateAddressDto {
  @ApiPropertyOptional({ example: 'Home' })
  @IsOptional()
  @IsString({ message: 'Label must be a string' })
  label?: string;

  @ApiProperty({ example: '123 Main St, Apt 4B' })
  @IsString({ message: 'Address line must be a string' })
  @IsNotEmpty({ message: 'Address line is required' })
  addressLine: string;

  @ApiPropertyOptional({ example: 'Black gate across from the park' })
  @IsOptional()
  @IsString({ message: 'Reference must be a string' })
  reference?: string;

  @ApiPropertyOptional({ example: 'Austin' })
  @IsOptional()
  @IsString({ message: 'City must be a string' })
  city?: string;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean({ message: 'isDefault must be a boolean value' })
  isDefault?: boolean;
}
