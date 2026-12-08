import test from "node:test";
import assert from "node:assert/strict";
import "reflect-metadata";
import prismaPkg from "@prisma/client";
import { PricesService } from "../backend/dist/modules/prices/prices.service.js";
import { DirectorateOpsService } from "../backend/dist/modules/directorate-ops/directorate-ops.service.js";
import { PlanningService } from "../backend/dist/modules/planning/planning.service.js";

const { OfficeLevel, RoleCode } = prismaPkg;

function createMockPrisma() {
  const offices = new Map([["off-1", { id: "off-1", nameEn: "Woreda 7", level: OfficeLevel.WOREDA, subcityCode: "AKAKI" }]]);
  const users = new Map([["u-1", { id: "u-1", fullName: "Officer One", roles: [{ role: { code: RoleCode.WOREDA_ADMIN } }], offices: [{ isActive: true, officeId: "off-1" }] }]]);
  const products = [];
  const observations = [];
  const associations = [];
  const campaigns = [];
  const trainings = [];
  const stakeholders = [];
  const referrals = [];
  const goals = [];
  const surveys = [];

  return {
    user: {
      findUnique: async ({ where }) => {
        const u = users.get(where.id);
        return u ? { ...u, offices: u.offices.map((o) => ({ ...o, office: offices.get(o.officeId) })) } : null;
      },
    },
    productReference: {
      findUnique: async ({ where }) => products.find((p) => p.id === where.id || p.code === where.code) || null,
      findMany: async () => products.map((p) => ({ ...p, observations: observations.filter((o) => o.productId === p.id) })),
      create: async ({ data }) => {
        const rec = { id: `prod-${products.length + 1}`, isActive: true, ...data };
        products.push(rec);
        return rec;
      },
    },
    marketPriceObservation: {
      create: async ({ data }) => {
        const rec = { id: `obs-${observations.length + 1}`, currency: "ETB", collectedAt: new Date(), market: null, office: offices.get(data.officeId), ...data };
        observations.push(rec);
        return rec;
      },
      findMany: async () => observations.map((o) => ({ ...o, product: products[0], collector: users.get(o.collectorId) })),
      count: async () => observations.length,
    },
    consumerAssociation: {
      create: async ({ data }) => {
        const rec = { id: `as-${associations.length + 1}`, ...data };
        associations.push(rec);
        return rec;
      },
      findMany: async () => associations,
      count: async () => associations.length,
    },
    awarenessCampaign: {
      create: async ({ data }) => {
        const rec = { id: `cp-${campaigns.length + 1}`, ...data };
        campaigns.push(rec);
        return rec;
      },
      findMany: async () => campaigns,
    },
    trainingSession: {
      create: async ({ data }) => {
        const rec = { id: `tr-${trainings.length + 1}`, ...data };
        trainings.push(rec);
        return rec;
      },
      findMany: async () => trainings,
      count: async () => trainings.length,
    },
    stakeholderOrganization: {
      create: async ({ data }) => {
        const rec = { id: `so-${stakeholders.length + 1}`, ...data };
        stakeholders.push(rec);
        return rec;
      },
      findMany: async () => stakeholders,
    },
    stakeholderReferral: {
      create: async ({ data }) => {
        const rec = { id: `sr-${referrals.length + 1}`, status: "SENT", sentAt: new Date(), ...data };
        referrals.push(rec);
        return rec;
      },
      findMany: async () => referrals,
    },
    strategicGoal: {
      create: async ({ data }) => {
        const rec = { id: `sg-${goals.length + 1}`, indicators: [], ...data };
        goals.push(rec);
        return rec;
      },
      findMany: async () => goals,
    },
    satisfactionSurvey: {
      create: async ({ data }) => {
        const rec = { id: `sv-${surveys.length + 1}`, ...data };
        surveys.push(rec);
        return rec;
      },
      findMany: async () => surveys,
    },
    case: { findMany: async () => [{ status: "RESOLVED_MUTUALLY" }] },
    anonymousReport: { findMany: async () => [{ status: "received" }] },
    inspection: { count: async () => 3 },
    inspectionFinding: { count: async () => 1 },
    correctiveAction: { count: async () => 1 },
    settlementOffer: { findMany: async () => [{ refundAmount: 1500 }] },
  };
}

test("Phases 2-4 services: prices, associations, awareness, stakeholders, planning KPIs & surveys", async () => {
  const db = createMockPrisma();
  const prices = new PricesService(db);
  const ops = new DirectorateOpsService(db);
  const planning = new PlanningService(db);

  const prod = await prices.createProduct("u-1", { code: "OIL-1L", nameEn: "Cooking Oil", nameAm: "ዘይት", category: "Food", unit: "1 litre" });
  await prices.recordObservation("u-1", { productId: prod.id, locationLabel: "Kality Market", recordedPrice: 185, sourceNote: "Field visit" });
  const pubPrices = await prices.getPublicPrices();
  assert.equal(pubPrices[0].averagePrice, 185);

  await ops.createAssociation("u-1", { name: "Kality Consumers", contactPerson: "Abebe", contactPhone: "0911000001", address: "Woreda 7", memberCount: 40 });
  await ops.createCampaign("u-1", { title: "Label Check", channel: "Forum", targetAudience: "Shoppers", summary: "Check expiry dates", reachedCount: 120, startDate: "2026-12-01" });
  await ops.createTraining("u-1", { title: "Consumer Rights", location: "Woreda Hall", topic: "Refunds", sessionDate: "2026-12-02", attendanceCount: 35 });
  const org = await ops.createStakeholder("u-1", { name: "EFDA", sector: "Food & Drug", contactName: "Focal", phone: "0111000002" });
  await ops.createReferral("u-1", { organizationId: org.id, reason: "Suspected adulterated oil" });

  await planning.createGoal("u-1", { title: "Market Compliance", fiscalYear: "2019", description: "Reduce violations" });
  await planning.submitSurvey("u-1", { timelyRating: 5, respectfulRating: 5, overallRating: 4 });

  const kpiRes = await planning.getPlanningAndKpis("u-1");
  assert.equal(kpiRes.liveKpis.complaintsResolved, 1);
  assert.equal(kpiRes.liveKpis.refundTotalEtb, 1500);
  assert.equal(kpiRes.liveKpis.consumersReached, 120);
  assert.equal(kpiRes.liveKpis.marketPricesCollected, 1);
  assert.equal(kpiRes.liveKpis.averageSatisfactionRating, 4);
});
