import { ChecklistStatus, EnforcementStatus, InspectionWorkflowStatus, OfficeLevel, RoleCode, SurveillanceStatus } from '@prisma/client';
import { OfficerContext } from '../cases/government-cases.helpers';

export const SUPERVISOR_ROLES: RoleCode[] = [
  RoleCode.WOREDA_ADMIN,
  RoleCode.SUBCITY_COORDINATOR,
  RoleCode.BUREAU_ADMIN,
  RoleCode.SYSTEM_SUPERADMIN,
];

export function officeWhereForActor(actor: OfficerContext) {
  if (actor.govRole === RoleCode.SYSTEM_SUPERADMIN || actor.level === OfficeLevel.CITY_BUREAU) return {};
  if (actor.level === OfficeLevel.SUBCITY) return { office: { subcityCode: actor.subcityCode || undefined } };
  return { officeId: actor.officeId || '__NONE__' };
}

export async function logSurveillanceAudit(
  tx: any,
  entityType: string,
  entityId: string,
  actorId: string,
  actionCode: string,
  notes?: string,
) {
  await tx.surveillanceAuditLog.create({
    data: { entityType, entityId, actorId, actionCode, notes: notes || null },
  });
}

export function buildSurveillanceReport(
  activities: any[],
  inspections: any[],
  findings: any[],
  actions: any[],
  enforcements: any[],
) {
  const now = new Date();
  const overdueActions = actions.filter((a) => !['COMPLIED', 'CLOSED'].includes(a.status) && new Date(a.deadline) < now).length;
  const byOfficeMap: Record<string, { office: string; activities: number; inspections: number }> = {};

  for (const a of activities) {
    const k = a.office?.nameEn || a.officeId;
    byOfficeMap[k] ??= { office: k, activities: 0, inspections: 0 };
    byOfficeMap[k].activities++;
  }
  for (const i of inspections) {
    const k = i.office?.nameEn || i.officeId;
    byOfficeMap[k] ??= { office: k, activities: 0, inspections: 0 };
    byOfficeMap[k].inspections++;
  }

  return {
    summary: {
      totalActivities: activities.length,
      activeActivities: activities.filter((a) => a.status === SurveillanceStatus.ACTIVE || a.status === SurveillanceStatus.PLANNED).length,
      totalInspections: inspections.length,
      completedInspections: inspections.filter((i) => i.status === InspectionWorkflowStatus.APPROVED || i.status === InspectionWorkflowStatus.CLOSED).length,
      pendingInspections: inspections.filter((i) => i.status === InspectionWorkflowStatus.SCHEDULED || i.status === InspectionWorkflowStatus.IN_PROGRESS || i.status === InspectionWorkflowStatus.SUBMITTED).length,
      compliantFindings: findings.filter((f) => f.checklistStatus === ChecklistStatus.COMPLIANT).length,
      violationsIdentified: findings.filter((f) => f.isViolation || f.checklistStatus === ChecklistStatus.NON_COMPLIANT).length,
      correctiveActionsIssued: actions.length,
      overdueCorrectiveActions: overdueActions,
      enforcementsRecommended: enforcements.length,
      enforcementsApproved: enforcements.filter((e) => e.status === EnforcementStatus.APPROVED || e.status === EnforcementStatus.EXECUTED).length,
    },
    byOffice: Object.values(byOfficeMap),
  };
}
