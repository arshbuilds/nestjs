import { plainToInstance } from "class-transformer"
import { IsEnum, IsInt, IsNotEmpty, IsOptional, IsString, IsUrl, Max, Min, MinLength, validateSync } from "class-validator"

enum Environment {
    Development = "development",
    Production = "production",
    Test = "test"
}

class EnvironmentVariables {
    @IsOptional()
    @IsEnum(Environment)
    NODE_ENV: Environment = Environment.Development
    @IsOptional()
    @IsInt()
    @Min(1)
    @Max(65535)
    PORT: number = 3000
    @IsString()
    @IsNotEmpty()
    @IsUrl({ protocols: ['postgres', 'postgresql'], require_tld: false, require_protocol: true })
    DATABASE_URL: string
    @IsString()
    @IsNotEmpty()
    @MinLength(32)
    JWT_SECRET: string
    @IsString()
    @IsOptional()
    JWT_EXPIRES_IN: string = '1h'
}

export function validate(config: Record<string, unknown>) {
    const validatedConfig = plainToInstance(EnvironmentVariables, config, {
        enableImplicitConversion: true,
    })
    const errors = validateSync(validatedConfig, { skipMissingProperties: false })
    if (errors.length > 0) {
        const details = errors
            .map((error) => `${error.property}: ${Object.values(error.constraints ?? {}).join(', ')}`)
            .join('; ')
        throw new Error(`Environment validation failed: ${details}`)
    }
    return validatedConfig
}