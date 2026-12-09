import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString } from 'class-validator';
import { MovementType } from '../../generated/prisma/enums.js';

export class AdjustStockDto {
  @ApiProperty({
    enum: [MovementType.IN, MovementType.ADJUSTMENT],
    example: MovementType.IN,
    description:
      'IN adds positive supplier merchandise; ADJUSTMENT applies a positive or negative recount delta',
  })
  @IsIn([MovementType.IN, MovementType.ADJUSTMENT], {
    message: 'Movement type must be IN or ADJUSTMENT',
  })
  type: typeof MovementType.IN | typeof MovementType.ADJUSTMENT;

  @ApiProperty({
    example: 15,
    description: 'Units to add (positive for IN; positive or negative non-zero integer for ADJUSTMENT)',
  })
  @Type(() => Number)
  @IsInt({ message: 'Quantity must be an integer' })
  quantity: number;

  @ApiPropertyOptional({ example: 'Supplier restock invoice #104' })
  @IsOptional()
  @IsString({ message: 'Reason must be a string' })
  reason?: string;
}
