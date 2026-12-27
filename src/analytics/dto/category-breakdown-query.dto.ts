import { IsEnum, IsOptional } from 'class-validator';
import { TransactionType } from '../../generated/prisma/enums.js';
import { DateRangeQueryDto } from './date-range-query.dto.js';

export class CategoryBreakdownQueryDto extends DateRangeQueryDto {
  @IsOptional()
  @IsEnum(TransactionType)
  type?: TransactionType;
}
