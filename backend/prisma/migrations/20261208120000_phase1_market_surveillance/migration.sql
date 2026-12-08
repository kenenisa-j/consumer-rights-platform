-- Phase 1: Market Surveillance, Form-01 Checklist, Tip-to-Inspection, Corrective Actions & Enforcement

CREATE TYPE "ChecklistStatus" AS ENUM ('COMPLIANT', 'NON_COMPLIANT', 'NOT_APPLICABLE', 'NOT_VERIFIED');
CREATE TYPE "SurveillanceStatus" AS ENUM ('PLANNED', 'ACTIVE', 'COMPLETED', 'CANCELLED');
CREATE TYPE "InspectionWorkflowStatus" AS ENUM ('SCHEDULED', 'IN_PROGRESS', 'SUBMITTED', 'APPROVED', 'RETURNED', 'CLOSED');
CREATE TYPE "CorrectiveActionStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'COMPLIED', 'OVERDUE', 'ESCALATED', 'CLOSED');
CREATE TYPE "EnforcementStatus" AS ENUM ('RECOMMENDED', 'APPROVED', 'REJECTED', 'EXECUTED');

CREATE TABLE "surveillance_activities" (
  "id" TEXT NOT NULL,
  "reference_number" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "sector" TEXT NOT NULL,
  "location" TEXT NOT NULL,
  "office_id" TEXT NOT NULL,
  "market_id" TEXT,
  "created_by_id" TEXT NOT NULL,
  "assigned_officer_id" TEXT,
  "status" "SurveillanceStatus" NOT NULL DEFAULT 'PLANNED',
  "scheduled_date" TIMESTAMP(3) NOT NULL,
  "completed_date" TIMESTAMP(3),
  "notes" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "surveillance_activities_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "surveillance_activities_reference_number_key" ON "surveillance_activities"("reference_number");
CREATE INDEX "surveillance_activities_office_id_status_idx" ON "surveillance_activities"("office_id", "status");
CREATE INDEX "surveillance_activities_market_id_idx" ON "surveillance_activities"("market_id");

ALTER TABLE "inspections"
  ADD COLUMN "surveillance_activity_id" TEXT,
  ADD COLUMN "anonymous_report_id" TEXT,
  ADD COLUMN "merchant_id" TEXT,
  ADD COLUMN "follow_up_of_inspection_id" TEXT,
  ADD COLUMN "supervisor_id" TEXT,
  ADD COLUMN "unregistered_business_name" TEXT,
  ADD COLUMN "business_owner_name" TEXT,
  ADD COLUMN "tin_number" TEXT,
  ADD COLUMN "business_sector" TEXT,
  ADD COLUMN "status" "InspectionWorkflowStatus" NOT NULL DEFAULT 'SCHEDULED',
  ADD COLUMN "overall_result" TEXT,
  ADD COLUMN "supervisor_remarks" TEXT,
  ADD COLUMN "supervisor_decision_at" TIMESTAMP(3),
  ADD COLUMN "completed_at" TIMESTAMP(3);

CREATE INDEX "inspections_surveillance_activity_id_idx" ON "inspections"("surveillance_activity_id");
CREATE INDEX "inspections_anonymous_report_id_idx" ON "inspections"("anonymous_report_id");
CREATE INDEX "inspections_merchant_id_idx" ON "inspections"("merchant_id");
CREATE INDEX "inspections_status_idx" ON "inspections"("status");

ALTER TABLE "inspection_findings"
  ADD COLUMN "criterion_code" TEXT,
  ADD COLUMN "criterion_label" TEXT,
  ADD COLUMN "checklist_status" "ChecklistStatus" NOT NULL DEFAULT 'NOT_VERIFIED',
  ADD COLUMN "violation_category" TEXT,
  ADD COLUMN "evidence_ref" TEXT,
  ADD COLUMN "inspector_remarks" TEXT,
  ALTER COLUMN "measured_value" DROP NOT NULL,
  ALTER COLUMN "unit" DROP NOT NULL;

CREATE TABLE "corrective_actions" (
  "id" TEXT NOT NULL,
  "inspection_id" TEXT,
  "surveillance_activity_id" TEXT,
  "case_id" TEXT,
  "merchant_id" TEXT,
  "assigned_officer_id" TEXT NOT NULL,
  "verified_by_id" TEXT,
  "required_action" TEXT NOT NULL,
  "deadline" TIMESTAMP(3) NOT NULL,
  "business_response" TEXT,
  "status" "CorrectiveActionStatus" NOT NULL DEFAULT 'OPEN',
  "verification_notes" TEXT,
  "verified_at" TIMESTAMP(3),
  "closed_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "corrective_actions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "corrective_actions_inspection_id_idx" ON "corrective_actions"("inspection_id");
CREATE INDEX "corrective_actions_status_deadline_idx" ON "corrective_actions"("status", "deadline");

CREATE TABLE "inspection_follow_ups" (
  "id" TEXT NOT NULL,
  "corrective_action_id" TEXT NOT NULL,
  "inspection_id" TEXT NOT NULL,
  "inspector_id" TEXT NOT NULL,
  "outcome" TEXT NOT NULL,
  "notes" TEXT NOT NULL,
  "checked_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "inspection_follow_ups_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "inspection_follow_ups_corrective_action_id_idx" ON "inspection_follow_ups"("corrective_action_id");

CREATE TABLE "enforcement_actions" (
  "id" TEXT NOT NULL,
  "inspection_id" TEXT,
  "corrective_action_id" TEXT,
  "case_id" TEXT,
  "office_id" TEXT NOT NULL,
  "recommended_by_id" TEXT NOT NULL,
  "approved_by_id" TEXT,
  "action_type" TEXT NOT NULL,
  "statutory_basis" TEXT,
  "details" TEXT NOT NULL,
  "status" "EnforcementStatus" NOT NULL DEFAULT 'RECOMMENDED',
  "decision_notes" TEXT,
  "decided_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "enforcement_actions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "enforcement_actions_office_id_status_idx" ON "enforcement_actions"("office_id", "status");

CREATE TABLE "surveillance_audit_logs" (
  "id" TEXT NOT NULL,
  "entity_type" TEXT NOT NULL,
  "entity_id" TEXT NOT NULL,
  "actor_id" TEXT NOT NULL,
  "action_code" TEXT NOT NULL,
  "notes" TEXT,
  "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "surveillance_audit_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "surveillance_audit_logs_entity_type_entity_id_timestamp_idx" ON "surveillance_audit_logs"("entity_type", "entity_id", "timestamp");

ALTER TABLE "surveillance_activities"
  ADD CONSTRAINT "surveillance_activities_office_id_fkey" FOREIGN KEY ("office_id") REFERENCES "administrative_offices"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "surveillance_activities_market_id_fkey" FOREIGN KEY ("market_id") REFERENCES "markets"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "surveillance_activities_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "surveillance_activities_assigned_officer_id_fkey" FOREIGN KEY ("assigned_officer_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "inspections"
  ADD CONSTRAINT "inspections_surveillance_activity_id_fkey" FOREIGN KEY ("surveillance_activity_id") REFERENCES "surveillance_activities"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "inspections_anonymous_report_id_fkey" FOREIGN KEY ("anonymous_report_id") REFERENCES "anonymous_reports"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "inspections_merchant_id_fkey" FOREIGN KEY ("merchant_id") REFERENCES "merchants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "inspections_follow_up_of_inspection_id_fkey" FOREIGN KEY ("follow_up_of_inspection_id") REFERENCES "inspections"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "inspections_supervisor_id_fkey" FOREIGN KEY ("supervisor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "corrective_actions"
  ADD CONSTRAINT "corrective_actions_inspection_id_fkey" FOREIGN KEY ("inspection_id") REFERENCES "inspections"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "corrective_actions_surveillance_activity_id_fkey" FOREIGN KEY ("surveillance_activity_id") REFERENCES "surveillance_activities"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "corrective_actions_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "corrective_actions_merchant_id_fkey" FOREIGN KEY ("merchant_id") REFERENCES "merchants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "corrective_actions_assigned_officer_id_fkey" FOREIGN KEY ("assigned_officer_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "corrective_actions_verified_by_id_fkey" FOREIGN KEY ("verified_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "inspection_follow_ups"
  ADD CONSTRAINT "inspection_follow_ups_corrective_action_id_fkey" FOREIGN KEY ("corrective_action_id") REFERENCES "corrective_actions"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "inspection_follow_ups_inspection_id_fkey" FOREIGN KEY ("inspection_id") REFERENCES "inspections"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "inspection_follow_ups_inspector_id_fkey" FOREIGN KEY ("inspector_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "enforcement_actions"
  ADD CONSTRAINT "enforcement_actions_inspection_id_fkey" FOREIGN KEY ("inspection_id") REFERENCES "inspections"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "enforcement_actions_corrective_action_id_fkey" FOREIGN KEY ("corrective_action_id") REFERENCES "corrective_actions"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "enforcement_actions_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "enforcement_actions_office_id_fkey" FOREIGN KEY ("office_id") REFERENCES "administrative_offices"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "enforcement_actions_recommended_by_id_fkey" FOREIGN KEY ("recommended_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "enforcement_actions_approved_by_id_fkey" FOREIGN KEY ("approved_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "surveillance_audit_logs"
  ADD CONSTRAINT "surveillance_audit_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
