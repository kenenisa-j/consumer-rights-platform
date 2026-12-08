-- Phases 2-4: Market Price Monitoring, Consumer Associations, Awareness & Training,
-- Stakeholder Coordination, Research & Knowledge, Strategic Planning/KPIs, Satisfaction Surveys

CREATE TABLE "product_references" (
  "id" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "name_en" TEXT NOT NULL,
  "name_am" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "unit" TEXT NOT NULL,
  "is_basic_good" BOOLEAN NOT NULL DEFAULT true,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT "product_references_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "product_references_code_key" ON "product_references"("code");

CREATE TABLE "market_price_observations" (
  "id" TEXT NOT NULL,
  "product_id" TEXT NOT NULL,
  "market_id" TEXT,
  "merchant_id" TEXT,
  "office_id" TEXT NOT NULL,
  "collector_id" TEXT NOT NULL,
  "location_label" TEXT NOT NULL,
  "recorded_price" DECIMAL(12,2) NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'ETB',
  "is_available" BOOLEAN NOT NULL DEFAULT true,
  "source_note" TEXT NOT NULL,
  "collected_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "market_price_observations_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "market_price_observations_product_id_collected_at_idx" ON "market_price_observations"("product_id", "collected_at");
CREATE INDEX "market_price_observations_office_id_idx" ON "market_price_observations"("office_id");

CREATE TABLE "consumer_associations" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "registration_no" TEXT,
  "office_id" TEXT NOT NULL,
  "contact_person" TEXT NOT NULL,
  "contact_phone" TEXT NOT NULL,
  "address" TEXT NOT NULL,
  "member_count" INTEGER NOT NULL DEFAULT 0,
  "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  "established_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "consumer_associations_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "consumer_associations_registration_no_key" ON "consumer_associations"("registration_no");
CREATE INDEX "consumer_associations_office_id_idx" ON "consumer_associations"("office_id");

CREATE TABLE "association_members" (
  "id" TEXT NOT NULL,
  "association_id" TEXT NOT NULL,
  "full_name" TEXT NOT NULL,
  "role_title" TEXT NOT NULL,
  "phone" TEXT,
  "joined_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "association_members_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "association_members_association_id_idx" ON "association_members"("association_id");

CREATE TABLE "association_activities" (
  "id" TEXT NOT NULL,
  "association_id" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "details" TEXT NOT NULL,
  "support_request" TEXT,
  "officer_feedback" TEXT,
  "status" TEXT NOT NULL DEFAULT 'PLANNED',
  "activity_date" TIMESTAMP(3) NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "association_activities_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "association_activities_association_id_idx" ON "association_activities"("association_id");

CREATE TABLE "awareness_campaigns" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "channel" TEXT NOT NULL,
  "target_audience" TEXT NOT NULL,
  "office_id" TEXT NOT NULL,
  "created_by_id" TEXT NOT NULL,
  "material_url" TEXT,
  "summary" TEXT NOT NULL,
  "reached_count" INTEGER NOT NULL DEFAULT 0,
  "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  "start_date" TIMESTAMP(3) NOT NULL,
  "end_date" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "awareness_campaigns_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "awareness_campaigns_office_id_idx" ON "awareness_campaigns"("office_id");

CREATE TABLE "training_sessions" (
  "id" TEXT NOT NULL,
  "campaign_id" TEXT,
  "office_id" TEXT NOT NULL,
  "facilitator_id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "location" TEXT NOT NULL,
  "topic" TEXT NOT NULL,
  "session_date" TIMESTAMP(3) NOT NULL,
  "attendance_count" INTEGER NOT NULL DEFAULT 0,
  "feedback_summary" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "training_sessions_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "training_sessions_office_id_idx" ON "training_sessions"("office_id");

CREATE TABLE "training_participants" (
  "id" TEXT NOT NULL,
  "session_id" TEXT NOT NULL,
  "full_name" TEXT NOT NULL,
  "affiliation" TEXT,
  "attended" BOOLEAN NOT NULL DEFAULT true,
  "feedback" TEXT,
  CONSTRAINT "training_participants_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "training_participants_session_id_idx" ON "training_participants"("session_id");

CREATE TABLE "stakeholder_organizations" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "sector" TEXT NOT NULL,
  "contact_name" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "email" TEXT,
  "address" TEXT,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT "stakeholder_organizations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "stakeholder_referrals" (
  "id" TEXT NOT NULL,
  "organization_id" TEXT NOT NULL,
  "office_id" TEXT NOT NULL,
  "case_id" TEXT,
  "inspection_id" TEXT,
  "reason" TEXT NOT NULL,
  "documents_sent" TEXT,
  "status" TEXT NOT NULL DEFAULT 'SENT',
  "response_received" TEXT,
  "final_outcome" TEXT,
  "sent_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "follow_up_date" TIMESTAMP(3),
  CONSTRAINT "stakeholder_referrals_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "stakeholder_referrals_office_id_status_idx" ON "stakeholder_referrals"("office_id", "status");

CREATE TABLE "research_projects" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "topic" TEXT NOT NULL,
  "lead_user_id" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PROPOSED',
  "findings" TEXT,
  "recommendations" TEXT,
  "follow_up_status" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "research_projects_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "knowledge_documents" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "summary" TEXT NOT NULL,
  "content_body" TEXT NOT NULL,
  "author_id" TEXT NOT NULL,
  "version" TEXT NOT NULL DEFAULT '1.0',
  "is_public" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "knowledge_documents_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "knowledge_documents_category_idx" ON "knowledge_documents"("category");

CREATE TABLE "strategic_goals" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "fiscal_year" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "strategic_goals_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "performance_indicators" (
  "id" TEXT NOT NULL,
  "goal_id" TEXT NOT NULL,
  "office_id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "unit" TEXT NOT NULL,
  "baseline" DECIMAL(12,2) NOT NULL,
  "annual_target" DECIMAL(12,2) NOT NULL,
  "monthly_target" DECIMAL(12,2) NOT NULL,
  "actual_value" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "reporting_period" TEXT NOT NULL,
  "challenges" TEXT,
  "corrective_action" TEXT,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "performance_indicators_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "performance_indicators_goal_id_idx" ON "performance_indicators"("goal_id");
CREATE INDEX "performance_indicators_office_id_idx" ON "performance_indicators"("office_id");

CREATE TABLE "satisfaction_surveys" (
  "id" TEXT NOT NULL,
  "case_id" TEXT,
  "office_id" TEXT,
  "respondent_user_id" TEXT,
  "received_response" BOOLEAN NOT NULL DEFAULT true,
  "problem_resolved" BOOLEAN NOT NULL DEFAULT true,
  "timely_rating" INTEGER NOT NULL,
  "respectful_rating" INTEGER NOT NULL,
  "overall_rating" INTEGER NOT NULL,
  "comments" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "satisfaction_surveys_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "satisfaction_surveys_office_id_idx" ON "satisfaction_surveys"("office_id");

ALTER TABLE "market_price_observations"
  ADD CONSTRAINT "market_price_observations_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product_references"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "market_price_observations_market_id_fkey" FOREIGN KEY ("market_id") REFERENCES "markets"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "market_price_observations_merchant_id_fkey" FOREIGN KEY ("merchant_id") REFERENCES "merchants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "market_price_observations_office_id_fkey" FOREIGN KEY ("office_id") REFERENCES "administrative_offices"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "market_price_observations_collector_id_fkey" FOREIGN KEY ("collector_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "consumer_associations"
  ADD CONSTRAINT "consumer_associations_office_id_fkey" FOREIGN KEY ("office_id") REFERENCES "administrative_offices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "association_members"
  ADD CONSTRAINT "association_members_association_id_fkey" FOREIGN KEY ("association_id") REFERENCES "consumer_associations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "association_activities"
  ADD CONSTRAINT "association_activities_association_id_fkey" FOREIGN KEY ("association_id") REFERENCES "consumer_associations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "awareness_campaigns"
  ADD CONSTRAINT "awareness_campaigns_office_id_fkey" FOREIGN KEY ("office_id") REFERENCES "administrative_offices"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "awareness_campaigns_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "training_sessions"
  ADD CONSTRAINT "training_sessions_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "awareness_campaigns"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "training_sessions_office_id_fkey" FOREIGN KEY ("office_id") REFERENCES "administrative_offices"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "training_sessions_facilitator_id_fkey" FOREIGN KEY ("facilitator_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "training_participants"
  ADD CONSTRAINT "training_participants_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "training_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "stakeholder_referrals"
  ADD CONSTRAINT "stakeholder_referrals_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "stakeholder_organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "stakeholder_referrals_office_id_fkey" FOREIGN KEY ("office_id") REFERENCES "administrative_offices"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "stakeholder_referrals_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "stakeholder_referrals_inspection_id_fkey" FOREIGN KEY ("inspection_id") REFERENCES "inspections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "research_projects"
  ADD CONSTRAINT "research_projects_lead_user_id_fkey" FOREIGN KEY ("lead_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "knowledge_documents"
  ADD CONSTRAINT "knowledge_documents_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "performance_indicators"
  ADD CONSTRAINT "performance_indicators_goal_id_fkey" FOREIGN KEY ("goal_id") REFERENCES "strategic_goals"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "performance_indicators_office_id_fkey" FOREIGN KEY ("office_id") REFERENCES "administrative_offices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "satisfaction_surveys"
  ADD CONSTRAINT "satisfaction_surveys_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "satisfaction_surveys_office_id_fkey" FOREIGN KEY ("office_id") REFERENCES "administrative_offices"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "satisfaction_surveys_respondent_user_id_fkey" FOREIGN KEY ("respondent_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
