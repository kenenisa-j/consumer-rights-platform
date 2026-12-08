import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  ChecklistStatus,
  CorrectiveActionStatus,
  EnforcementStatus,
  SurveillanceStatus,
} from '@prisma/client';

export class CreateActivityDto {
  @IsNotEmpty() @IsString() @MaxLength(200) title!: string;
  @IsNotEmpty() @IsString() @MaxLength(120) sector!: string;
  @IsNotEmpty() @IsString() @MaxLength(200) location!: string;
  @IsOptional() @IsString() marketId?: string;
  @IsOptional() @IsString() assignedOfficerId?: string;
  @IsNotEmpty() @IsDateString() scheduledDate!: string;
  @IsOptional() @IsString() @MaxLength(1000) notes?: string;
}

export class UpdateActivityDto {
  @IsOptional() @IsEnum(SurveillanceStatus) status?: SurveillanceStatus;
  @IsOptional() @IsString() assignedOfficerId?: string;
  @IsOptional() @IsString() @MaxLength(1000) notes?: string;
}

export class CreateSurveillanceInspectionDto {
  @IsOptional() @IsString() surveillanceActivityId?: string;
  @IsOptional() @IsString() tipReference?: string;
  @IsOptional() @IsString() merchantId?: string;
  @IsOptional() @IsString() followUpOfInspectionId?: string;
  @IsOptional() @IsString() leadInspectorId?: string;
  @IsNotEmpty() @IsDateString() inspectionDate!: string;
  @IsNotEmpty() @IsString() @MaxLength(200) locationName!: string;
  @IsNotEmpty() @IsString() @MaxLength(100) inspectionType!: string;
  @IsOptional() @IsString() @MaxLength(200) unregisteredBusinessName?: string;
  @IsOptional() @IsString() @MaxLength(150) businessOwnerName?: string;
  @IsOptional() @IsString() @MaxLength(50) tinNumber?: string;
  @IsOptional() @IsString() @MaxLength(120) businessSector?: string;
  @IsNotEmpty() @IsString() @MaxLength(1000) summary!: string;
}

export class ChecklistItemDto {
  @IsNotEmpty() @IsString() @MaxLength(64) criterionCode!: string;
  @IsNotEmpty() @IsString() @MaxLength(200) criterionLabel!: string;
  @IsNotEmpty() @IsEnum(ChecklistStatus) checklistStatus!: ChecklistStatus;
  @IsOptional() @IsString() @MaxLength(100) violationCategory?: string;
  @IsOptional() @IsNumber() nominalValue?: number;
  @IsOptional() @IsNumber() measuredValue?: number;
  @IsOptional() @IsString() @MaxLength(50) unit?: string;
  @IsOptional() @IsString() @MaxLength(300) evidenceRef?: string;
  @IsOptional() @IsString() @MaxLength(1000) inspectorRemarks?: string;
}

export class SubmitChecklistDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ChecklistItemDto)
  items!: ChecklistItemDto[];

  @IsNotEmpty() @IsString() @MaxLength(60) overallResult!: string;
  @IsOptional() @IsString() @MaxLength(1000) actionTaken?: string;
}

export class ReviewInspectionDto {
  @IsNotEmpty() @IsBoolean() approved!: boolean;
  @IsOptional() @IsString() @MaxLength(1000) remarks?: string;
}

export class CreateCorrectiveActionDto {
  @IsOptional() @IsString() inspectionId?: string;
  @IsOptional() @IsString() surveillanceActivityId?: string;
  @IsOptional() @IsString() caseId?: string;
  @IsOptional() @IsString() merchantId?: string;
  @IsNotEmpty() @IsString() @MaxLength(1000) requiredAction!: string;
  @IsNotEmpty() @IsDateString() deadline!: string;
}

export class VerifyCorrectiveActionDto {
  @IsNotEmpty() @IsEnum(CorrectiveActionStatus) status!: CorrectiveActionStatus;
  @IsOptional() @IsString() @MaxLength(1000) verificationNotes?: string;
  @IsOptional() @IsString() @MaxLength(1000) businessResponse?: string;
}

export class RecordFollowUpDto {
  @IsNotEmpty() @IsString() @MaxLength(80) outcome!: string;
  @IsNotEmpty() @IsString() @MaxLength(1000) notes!: string;
  @IsOptional() @IsString() followUpInspectionId?: string;
}

export class RecommendEnforcementDto {
  @IsOptional() @IsString() inspectionId?: string;
  @IsOptional() @IsString() correctiveActionId?: string;
  @IsOptional() @IsString() caseId?: string;
  @IsNotEmpty() @IsString() @MaxLength(120) actionType!: string;
  @IsOptional() @IsString() @MaxLength(200) statutoryBasis?: string;
  @IsNotEmpty() @IsString() @MaxLength(2000) details!: string;
}

export class DecideEnforcementDto {
  @IsNotEmpty() @IsEnum(EnforcementStatus) status!: EnforcementStatus;
  @IsOptional() @IsString() @MaxLength(1000) decisionNotes?: string;
}
