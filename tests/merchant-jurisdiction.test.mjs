import test from "node:test";
import assert from "node:assert/strict";
import "reflect-metadata";
import { ForbiddenException, NotFoundException } from "@nestjs/common";
import prismaPkg from "@prisma/client";
const { OfficeLevel, RoleCode } = prismaPkg;
import { MerchantsService } from "../backend/dist/modules/merchants/merchants.service.js";
import { MerchantsController } from "../backend/dist/modules/merchants/merchants.controller.js";

function createMockPrisma() {
  const offices = new Map([
    ["off-bureau", { id: "off-bureau", code: "AA-BUREAU", nameEn: "City Bureau", level: OfficeLevel.CITY_BUREAU, subcityCode: null }],
    ["off-sc-ak", { id: "off-sc-ak", code: "SC-AKAKI", nameEn: "Akaki Sub-City", level: OfficeLevel.SUBCITY, subcityCode: "AKAKI-KALITY" }],
    ["off-sc-bole", { id: "off-sc-bole", code: "SC-BOLE", nameEn: "Bole Sub-City", level: OfficeLevel.SUBCITY, subcityCode: "BOLE" }],
    ["off-wo-ak-7", { id: "off-wo-ak-7", code: "WO-AK-07", nameEn: "Akaki Woreda 7", level: OfficeLevel.WOREDA, subcityCode: "AKAKI-KALITY" }],
    ["off-wo-ak-3", { id: "off-wo-ak-3", code: "WO-AK-03", nameEn: "Akaki Woreda 3", level: OfficeLevel.WOREDA, subcityCode: "AKAKI-KALITY" }],
    ["off-wo-bole-3", { id: "off-wo-bole-3", code: "WO-BOLE-03", nameEn: "Bole Woreda 3", level: OfficeLevel.WOREDA, subcityCode: "BOLE" }],
  ]);

  const users = new Map([
    ["u-bureau-officer", { id: "u-bureau-officer", roles: [{ role: { code: RoleCode.BUREAU_OFFICER } }], offices: [{ isActive: true, officeId: "off-bureau" }] }],
    ["u-bureau-admin", { id: "u-bureau-admin", roles: [{ role: { code: RoleCode.BUREAU_ADMIN } }], offices: [{ isActive: true, officeId: "off-bureau" }] }],
    ["u-sc-ak", { id: "u-sc-ak", roles: [{ role: { code: RoleCode.SUBCITY_COORDINATOR } }], offices: [{ isActive: true, officeId: "off-sc-ak" }] }],
    ["u-sc-bole", { id: "u-sc-bole", roles: [{ role: { code: RoleCode.SUBCITY_COORDINATOR } }], offices: [{ isActive: true, officeId: "off-sc-bole" }] }],
    ["u-wo-ak-7", { id: "u-wo-ak-7", roles: [{ role: { code: RoleCode.WOREDA_OFFICER } }], offices: [{ isActive: true, officeId: "off-wo-ak-7" }] }],
    ["u-wo-ak-3", { id: "u-wo-ak-3", roles: [{ role: { code: RoleCode.WOREDA_OFFICER } }], offices: [{ isActive: true, officeId: "off-wo-ak-3" }] }],
    ["u-consumer", { id: "u-consumer", roles: [{ role: { code: RoleCode.CONSUMER } }], offices: [] }],
  ]);

  const merchants = new Map([
    [
      "m-ak-7",
      {
        id: "m-ak-7",
        registrationNumber: "AA-TRD-0001",
        tradeName: "Gebriel Grain Traders",
        woredaOfficeId: "off-wo-ak-7",
        woredaOffice: offices.get("off-wo-ak-7"),
        market: null,
        staff: [{ id: "ms-1", roleInBusiness: "OWNER", isPrimaryContact: true, user: { id: "u-biz", fullName: "Owner One" } }],
      },
    ],
  ]);

  return {
    user: {
      findUnique: async ({ where }) => {
        const u = users.get(where.id);
        if (!u) return null;
        return {
          ...u,
          offices: u.offices.map((o) => ({ ...o, office: offices.get(o.officeId) })),
        };
      },
    },
    merchant: {
      findUnique: async ({ where }) => merchants.get(where.id) || null,
    },
  };
}

test("MerchantsService.findById enforces office jurisdiction", async () => {
  const service = new MerchantsService(createMockPrisma());
  const controller = new MerchantsController(service);

  // Authorized Woreda officer (same Woreda)
  const sameWoreda = await controller.findOne({ user: { id: "u-wo-ak-7" } }, "m-ak-7");
  assert.equal(sameWoreda.id, "m-ak-7");
  assert.equal("phoneNumber" in sameWoreda.staff[0].user, false);

  // Authorized Sub-City coordinator (parent Sub-City)
  const sameSubcity = await service.findById("u-sc-ak", "m-ak-7");
  assert.equal(sameSubcity.id, "m-ak-7");

  // Bureau-level access (BUREAU_OFFICER and BUREAU_ADMIN)
  const bureauOfficer = await service.findById("u-bureau-officer", "m-ak-7");
  assert.equal(bureauOfficer.id, "m-ak-7");
  const bureauAdmin = await service.findById("u-bureau-admin", "m-ak-7");
  assert.equal(bureauAdmin.id, "m-ak-7");

  // Cross-Woreda access refused
  await assert.rejects(() => service.findById("u-wo-ak-3", "m-ak-7"), ForbiddenException);

  // Cross-Sub-City access refused
  await assert.rejects(() => service.findById("u-sc-bole", "m-ak-7"), ForbiddenException);

  // Unauthorized non-government user refused
  await assert.rejects(() => service.findById("u-consumer", "m-ak-7"), ForbiddenException);

  // Non-existent merchant returns NotFoundException for authorized user
  await assert.rejects(() => service.findById("u-bureau-admin", "missing-id"), NotFoundException);
});
