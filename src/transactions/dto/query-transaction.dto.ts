import { IsDateString, IsEnum, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Max, Min } from "class-validator";
import { TransactionType } from "../../generated/prisma/enums.js";
import { Type } from "class-transformer";

export class QueryTransactionDto {
    
    @IsOptional()
    @IsEnum(TransactionType)
    type?: TransactionType;
    
    @IsOptional()
    @IsString()
    @IsNotEmpty()
    categoryId?: string;
    
    @IsOptional()
    @IsDateString()
    from?: string;
    
    @IsOptional()
    @IsDateString()
    to?: string;
    
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    page: number = 1;
    
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(100)
    limit: number = 20;
    
    @IsOptional()
    @IsIn(['date', 'amount', 'createdAt'])
    sortBy?: 'date' | 'amount' | 'createdAt' = 'date';
    
    @IsOptional()
    @IsIn(['asc', 'desc'])
    sortOrder?: 'asc' | 'desc' = 'desc';

}