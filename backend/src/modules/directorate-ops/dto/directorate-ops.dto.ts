import { IsBoolean, IsDateString, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class CreateAssociationDto {
  @IsNotEmpty() @IsString() @MaxLength(160) name!: string;
  @IsOptional() @IsString() @MaxLength(60) registrationNo?: string;
  @IsNotEmpty() @IsString() @MaxLength(120) contactPerson!: string;
  @IsNotEmpty() @IsString() @MaxLength(30) contactPhone!: string;
  @IsNotEmpty() @IsString() @MaxLength(200) address!: string;
  @IsOptional() @IsInt() @Min(0) memberCount?: number;
}

export class AddAssociationActivityDto {
  @IsNotEmpty() @IsString() @MaxLength(60) kind!: string;
  @IsNotEmpty() @IsString() @MaxLength(160) title!: string;
  @IsNotEmpty() @IsString() @MaxLength(1000) details!: string;
  @IsOptional() @IsString() @MaxLength(500) supportRequest?: string;
  @IsOptional() @IsString() @MaxLength(500) officerFeedback?: string;
  @IsNotEmpty() @IsDateString() activityDate!: string;
}

export class CreateCampaignDto {
  @IsNotEmpty() @IsString() @MaxLength(160) title!: string;
  @IsNotEmpty() @IsString() @MaxLength(60) channel!: string;
  @IsNotEmpty() @IsString() @MaxLength(120) targetAudience!: string;
  @IsNotEmpty() @IsString() @MaxLength(1000) summary!: string;
  @IsOptional() @IsString() @MaxLength(300) materialUrl?: string;
  @IsOptional() @IsInt() @Min(0) reachedCount?: number;
  @IsNotEmpty() @IsDateString() startDate!: string;
}

export class CreateTrainingDto {
  @IsOptional() @IsString() campaignId?: string;
  @IsNotEmpty() @IsString() @MaxLength(160) title!: string;
  @IsNotEmpty() @IsString() @MaxLength(160) location!: string;
  @IsNotEmpty() @IsString() @MaxLength(160) topic!: string;
  @IsNotEmpty() @IsDateString() sessionDate!: string;
  @IsOptional() @IsInt() @Min(0) attendanceCount?: number;
  @IsOptional() @IsString() @MaxLength(500) feedbackSummary?: string;
}

export class CreateStakeholderDto {
  @IsNotEmpty() @IsString() @MaxLength(160) name!: string;
  @IsNotEmpty() @IsString() @MaxLength(100) sector!: string;
  @IsNotEmpty() @IsString() @MaxLength(120) contactName!: string;
  @IsNotEmpty() @IsString() @MaxLength(30) phone!: string;
  @IsOptional() @IsString() @MaxLength(120) email?: string;
}

export class CreateReferralDto {
  @IsNotEmpty() @IsString() organizationId!: string;
  @IsOptional() @IsString() caseId?: string;
  @IsOptional() @IsString() inspectionId?: string;
  @IsNotEmpty() @IsString() @MaxLength(1000) reason!: string;
  @IsOptional() @IsString() @MaxLength(500) documentsSent?: string;
  @IsOptional() @IsDateString() followUpDate?: string;
}

export class UpdateReferralDto {
  @IsNotEmpty() @IsString() @MaxLength(50) status!: string;
  @IsOptional() @IsString() @MaxLength(1000) responseReceived?: string;
  @IsOptional() @IsString() @MaxLength(1000) finalOutcome?: string;
}

export class CreateResearchDto {
  @IsNotEmpty() @IsString() @MaxLength(200) title!: string;
  @IsNotEmpty() @IsString() @MaxLength(160) topic!: string;
  @IsOptional() @IsString() @MaxLength(2000) findings?: string;
  @IsOptional() @IsString() @MaxLength(2000) recommendations?: string;
}

export class CreateKnowledgeDocDto {
  @IsNotEmpty() @IsString() @MaxLength(200) title!: string;
  @IsNotEmpty() @IsString() @MaxLength(80) category!: string;
  @IsNotEmpty() @IsString() @MaxLength(500) summary!: string;
  @IsNotEmpty() @IsString() @MaxLength(5000) contentBody!: string;
  @IsOptional() @IsBoolean() isPublic?: boolean;
}
