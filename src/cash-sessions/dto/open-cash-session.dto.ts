import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class OpenCashSessionDto {
  @ApiProperty({
    example: 100.0,
    description: 'Initial physical cash float placed in the register drawer',
  })
  @Type(() => Number)
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'openingAmount must be a valid number with up to 2 decimal places' },
  )
  @Min(0, { message: 'openingAmount cannot be negative' })
  openingAmount: number;

  @ApiPropertyOptional({ example: 'Morning shift float verified' })
  @IsOptional()
  @IsString({ message: 'Notes must be a string' })
  notes?: string;
}
