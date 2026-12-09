import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Min } from 'class-validator';

export class PosSaleQueryDto {
  @ApiPropertyOptional({
    example: 1,
    description: 'Filter POS sales by cash register session ID',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'cashSessionId must be an integer' })
  @Min(1, { message: 'cashSessionId must be a positive integer' })
  cashSessionId?: number;
}
