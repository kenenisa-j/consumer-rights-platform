import { IsBoolean, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class CreateGoalDto {
  @IsNotEmpty() @IsString() @MaxLength(200) title!: string;
  @IsNotEmpty() @IsString() @MaxLength(30) fiscalYear!: string;
  @IsNotEmpty() @IsString() @MaxLength(1000) description!: string;
}

export class CreateIndicatorDto {
  @IsNotEmpty() @IsString() goalId!: string;
  @IsNotEmpty() @IsString() @MaxLength(160) name!: string;
  @IsNotEmpty() @IsString() @MaxLength(40) unit!: string;
  @IsNotEmpty() @IsNumber() baseline!: number;
  @IsNotEmpty() @IsNumber() annualTarget!: number;
  @IsNotEmpty() @IsNumber() monthlyTarget!: number;
  @IsOptional() @IsNumber() actualValue?: number;
  @IsNotEmpty() @IsString() @MaxLength(60) reportingPeriod!: string;
  @IsOptional() @IsString() @MaxLength(500) challenges?: string;
  @IsOptional() @IsString() @MaxLength(500) correctiveAction?: string;
}

export class SubmitSurveyDto {
  @IsOptional() @IsString() caseId?: string;
  @IsOptional() @IsString() officeId?: string;
  @IsOptional() @IsBoolean() receivedResponse?: boolean;
  @IsOptional() @IsBoolean() problemResolved?: boolean;
  @IsNotEmpty() @IsInt() @Min(1) @Max(5) timelyRating!: number;
  @IsNotEmpty() @IsInt() @Min(1) @Max(5) respectfulRating!: number;
  @IsNotEmpty() @IsInt() @Min(1) @Max(5) overallRating!: number;
  @IsOptional() @IsString() @MaxLength(1000) comments?: string;
}
