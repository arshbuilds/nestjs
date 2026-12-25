import { Transform } from "class-transformer";
import { IsNotEmpty, IsString, MaxLength, MinLength } from "class-validator";

export class UpdateCategoryDto {
    @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim().toLowerCase() : value)
    @IsString()
    @IsNotEmpty()   
    @MaxLength(50)
    name: string;
}