import { IsDateString, IsEnum, IsNotEmpty, IsNumber, IsPositive, IsString, Max, MaxLength } from "class-validator";
import { TransactionType } from "../../generated/prisma/enums.js";
import { Transform } from "class-transformer";

export class CreateTransactionDto {
    @IsNumber({maxDecimalPlaces: 2})
    @IsPositive()
    @Max(9_999_999_999.99)
    amount: number

    @IsEnum(TransactionType)
    type: TransactionType

    @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value)) 
    @IsString()
    @IsNotEmpty()
    @MaxLength(255)
    description: string;

    @IsDateString()
    date: string;

    @IsString()
    @IsNotEmpty()
    categoryId: string
}