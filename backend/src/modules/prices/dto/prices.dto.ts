import { IsBoolean, IsNotEmpty, IsNumber, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class CreateProductDto {
  @IsNotEmpty() @IsString() @MaxLength(50) code!: string;
  @IsNotEmpty() @IsString() @MaxLength(150) nameEn!: string;
  @IsNotEmpty() @IsString() @MaxLength(150) nameAm!: string;
  @IsNotEmpty() @IsString() @MaxLength(100) category!: string;
  @IsNotEmpty() @IsString() @MaxLength(50) unit!: string;
  @IsOptional() @IsBoolean() isBasicGood?: boolean;
}

export class RecordPriceDto {
  @IsNotEmpty() @IsString() productId!: string;
  @IsOptional() @IsString() marketId?: string;
  @IsOptional() @IsString() merchantId?: string;
  @IsNotEmpty() @IsString() @MaxLength(160) locationLabel!: string;
  @IsNotEmpty() @IsNumber() @Min(0.01) recordedPrice!: number;
  @IsOptional() @IsBoolean() isAvailable?: boolean;
  @IsNotEmpty() @IsString() @MaxLength(200) sourceNote!: string;
}
