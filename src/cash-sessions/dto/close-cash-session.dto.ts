import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class CloseCashSessionDto {
  @ApiProperty({
    example: 345.5,
    description: 'Actual physical cash counted inside the register drawer at shift close',
  })
  @Type(() => Number)
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'closingAmount must be a valid number with up to 2 decimal places' },
  )
  @Min(0, { message: 'closingAmount cannot be negative' })
  closingAmount: number;

  @ApiPropertyOptional({ example: 'End-of-day drawer count completed' })
  @IsOptional()
  @IsString({ message: 'Notes must be a string' })
  notes?: string;
}
