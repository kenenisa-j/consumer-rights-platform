import test from "node:test";
import assert from "node:assert/strict";
import "reflect-metadata";
import { ForbiddenException } from "@nestjs/common";
import prismaPkg from "@prisma/client";
import { SurveillanceService } from "../backend/dist/modules/surveillance/surveillance.service.js";
import { SurveillanceController } from "../backend/dist/modules/surveillance/surveillance.controller.js";

const { ChecklistStatus, EnforcementStatus, InspectionWorkflowStatus, OfficeLevel, RoleCode, SurveillanceStatus } = prismaPkg;

function createMockPrisma() {
  const offices = new Map([
    ["off-wo-1", { id: "off-wo-1", nameEn: "Akaki Woreda 7", level: OfficeLevel.WOREDA, subcityCode: "AKAKI" }],
    ["off-wo-2", { id: "off-wo-2", nameEn: "Bole Woreda 3", level: OfficeLevel.WOREDA, subcityCode: "BOLE" }],
  ]);
  const users = new Map([
    ["u-wo-1", { id: "u-wo-1", roles: [{ role: { code: RoleCode.WOREDA_ADMIN } }], offices: [{ isActive: true, officeId: "off-wo-1" }] }],
    ["u-wo-2", { id: "u-wo-2", roles: [{ role: { code: RoleCode.WOREDA_OFFICER } }], offices: [{ isActive: true, officeId: "off-wo-2" }] }],
    ["u-consumer", { id: "u-consumer", roles: [{ role: { code: RoleCode.CONSUMER } }], offices: [] }],
  ]);
  const activities = [];
  const inspections = [];
  const findings = [];
  const correctiveActions = [];
  const followUps = [];
  const enforcements = [];
  const audits = [];
  const tips = new Map([
    ["tip-1", { id: "tip-1", referenceNumber: "TIP-2026-00001", destinationOfficeId: "off-wo-1", destinationOffice: offices.get("off-wo-1"), status: "received" }],
  ]);

  const tx = {
    surveillanceActivity: {
      create: async ({ data }) => {
        const rec = { id: `act-${activities.length + 1}`, status: SurveillanceStatus.PLANNED, ...data };
        activities.push(rec);
        return rec;
      },
    },
    inspection: {
      create: async ({ data }) => {
        const rec = { id: `insp-${inspections.length + 1}`, ...data };
        inspections.push(rec);
        return rec;
      },
      update: async ({ where, data }) => {
        const rec = inspections.find((i) => i.id === where.id);
        Object.assign(rec, data);
        return { ...rec, findings: findings.filter((f) => f.inspectionId === rec.id) };
      },
    },
    inspectionFinding: {
      deleteMany: async ({ where }) => {
        for (let i = findings.length - 1; i >= 0; i--) if (findings[i].inspectionId === where.inspectionId) findings.splice(i, 1);
      },
      create: async ({ data }) => {
        const rec = { id: `f-${findings.length + 1}`, ...data };
        findings.push(rec);
        return rec;
      },
    },
    correctiveAction: {
      create: async ({ data }) => {
        const rec = { id: `ca-${correctiveActions.length + 1}`, status: "OPEN", ...data };
        correctiveActions.push(rec);
        return rec;
      },
    },
    inspectionFollowUp: {
      create: async ({ data }) => {
        const rec = { id: `fu-${followUps.length + 1}`, ...data };
        followUps.push(rec);
        return rec;
      },
    },
    enforcementAction: {
      create: async ({ data }) => {
        const rec = { id: `enf-${enforcements.length + 1}`, status: EnforcementStatus.RECOMMENDED, ...data };
        enforcements.push(rec);
        return rec;
      },
      update: async ({ where, data }) => {
        const rec = enforcements.find((e) => e.id === where.id);
        Object.assign(rec, data);
        return rec;
      },
    },
    anonymousReport: {
      update: async ({ where, data }) => Object.assign(tips.get(where.id), data),
    },
    anonymousReportAuditLog: { create: async () => ({}) },
    surveillanceAuditLog: { create: async ({ data }) => audits.push(data) },
  };

  return {
    $transaction: async (fn) => fn(tx),
    user: {
      findUnique: async ({ where }) => {
        const u = users.get(where.id);
        if (!u) return null;
        return { ...u, offices: u.offices.map((o) => ({ ...o, office: offices.get(o.officeId) })) };
      },
    },
    anonymousReport: {
      findFirst: async ({ where }) => tips.get("tip-1")?.referenceNumber === where.OR?.[0]?.referenceNumber ? tips.get("tip-1") : null,
    },
    surveillanceActivity: { count: async () => activities.length, findMany: async () => activities },
    inspection: {
      findMany: async () => inspections,
      findUnique: async ({ where }) => {
        const rec = inspections.find((i) => i.id === where.id);
        return rec ? { ...rec, office: offices.get(rec.officeId) } : null;
      },
    },
    inspectionFinding: { findMany: async () => findings },
    correctiveAction: {
      findMany: async () => correctiveActions,
      findUnique: async ({ where }) => correctiveActions.find((c) => c.id === where.id) || null,
    },
    enforcementAction: {
      findMany: async () => enforcements,
      findUnique: async ({ where }) => {
        const rec = enforcements.find((e) => e.id === where.id);
        return rec ? { ...rec, office: offices.get(rec.officeId) } : null;
      },
    },
  };
}

test("Surveillance workflow: activity, tip-to-inspection, Form-01 checklist, corrective action, enforcement & jurisdiction", async () => {
  const service = new SurveillanceService(createMockPrisma());
  const controller = new SurveillanceController(service);

  const act = await controller.createActivity(
    { user: { id: "u-wo-1" } },
    { title: "Q1 Food Market Sweep", sector: "Food", location: "Kality Market", scheduledDate: "2026-12-10" },
  );
  assert.match(act.referenceNumber, /^MS-/);

  const insp = await controller.createInspection(
    { user: { id: "u-wo-1" } },
    {
      tipReference: "TIP-2026-00001",
      inspectionDate: "2026-12-10",
      locationName: "Kality Market",
      inspectionType: "Tip-Triggered Inspection",
      unregisteredBusinessName: "Sample Shop",
      tinNumber: "0012345678",
      summary: "Check expired goods",
    },
  );
  assert.equal(insp.anonymousReportId, "tip-1");
  assert.equal(insp.status, InspectionWorkflowStatus.SCHEDULED);

  const checked = await controller.submitChecklist({ user: { id: "u-wo-1" } }, insp.id, {
    overallResult: "NON_COMPLIANT",
    items: [
      { criterionCode: "EXPIRED_ADULTERATED", criterionLabel: "Expired products", checklistStatus: ChecklistStatus.NON_COMPLIANT, inspectorRemarks: "Expired oil" },
      { criterionCode: "PRICE_LIST_DISPLAY", criterionLabel: "Price list", checklistStatus: ChecklistStatus.COMPLIANT },
    ],
  });
  assert.equal(checked.status, InspectionWorkflowStatus.SUBMITTED);
  assert.equal(checked.findings.length, 2);

  // Cross-office supervisor cannot approve/return another Woreda's inspection
  await assert.rejects(
    () => controller.reviewInspection({ user: { id: "u-wo-2" } }, insp.id, { approved: true }),
    ForbiddenException,
  );

  const approved = await controller.reviewInspection({ user: { id: "u-wo-1" } }, insp.id, { approved: true, remarks: "Verified" });
  assert.equal(approved.status, InspectionWorkflowStatus.APPROVED);

  const ca = await controller.createCorrectiveAction(
    { user: { id: "u-wo-1" } },
    { inspectionId: insp.id, requiredAction: "Remove expired stock", deadline: "2026-12-20" },
  );
  const fu = await controller.recordFollowUp({ user: { id: "u-wo-1" } }, ca.id, { outcome: "Complied", notes: "Verified removed" });
  assert.equal(fu.correctiveActionId, ca.id);

  const enf = await controller.recommendEnforcement(
    { user: { id: "u-wo-1" } },
    { inspectionId: insp.id, correctiveActionId: ca.id, actionType: "Administrative warning", details: "First offense" },
  );
  const decided = await controller.decideEnforcement({ user: { id: "u-wo-1" } }, enf.id, { status: EnforcementStatus.APPROVED });
  assert.equal(decided.status, EnforcementStatus.APPROVED);

  const report = await controller.getReport({ user: { id: "u-wo-1" } });
  assert.equal(report.summary.totalActivities, 1);
  assert.equal(report.summary.totalInspections, 1);
  assert.equal(report.summary.violationsIdentified, 1);

  // Non-government consumer is rejected
  await assert.rejects(() => service.listActivities("u-consumer"), ForbiddenException);
});
