import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Min } from 'class-validator';

export class ProductQueryDto {
  @ApiPropertyOptional({ example: 1, description: 'Filter by category ID' })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'categoryId must be an integer' })
  @Min(1, { message: 'categoryId must be a positive integer' })
  categoryId?: number;

  @ApiPropertyOptional({
    example: 'headphones',
    description: 'Case-insensitive search by SKU, name, or description',
  })
  @IsOptional()
  @IsString({ message: 'Search term must be a string' })
  search?: string;
}
