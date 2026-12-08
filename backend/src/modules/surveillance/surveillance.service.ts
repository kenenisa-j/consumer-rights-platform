import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import {
  ChecklistStatus,
  CorrectiveActionStatus,
  InspectionWorkflowStatus,
  SurveillanceStatus,
} from '@prisma/client';
import { PrismaService } from '../../lib/database/prisma.service';
import { assertOfficerJurisdiction, resolveOfficerContext } from '../cases/government-cases.helpers';
import {
  buildSurveillanceReport,
  logSurveillanceAudit,
  officeWhereForActor,
  SUPERVISOR_ROLES,
} from './surveillance.helpers';
import {
  CreateActivityDto,
  CreateCorrectiveActionDto,
  CreateSurveillanceInspectionDto,
  DecideEnforcementDto,
  RecommendEnforcementDto,
  RecordFollowUpDto,
  ReviewInspectionDto,
  SubmitChecklistDto,
  UpdateActivityDto,
  VerifyCorrectiveActionDto,
} from './dto/surveillance.dto';

@Injectable()
export class SurveillanceService {
  constructor(private readonly prisma: PrismaService) {}

  async getReport(actorUserId: string) {
    const actor = await resolveOfficerContext(this.prisma, actorUserId);
    const scope = officeWhereForActor(actor);
    const [activities, inspections, findings, actions, enforcements] = await Promise.all([
      this.prisma.surveillanceActivity.findMany({ where: scope, include: { office: { select: { nameEn: true, subcityCode: true, level: true } } } }),
      this.prisma.inspection.findMany({ where: scope, include: { office: { select: { nameEn: true, subcityCode: true } } } }),
      this.prisma.inspectionFinding.findMany({ where: { inspection: scope } }),
      this.prisma.correctiveAction.findMany({ where: { OR: [{ inspection: scope }, { surveillanceActivity: scope }] } }),
      this.prisma.enforcementAction.findMany({ where: scope }),
    ]);

    return buildSurveillanceReport(activities, inspections, findings, actions, enforcements);
  }

  async listActivities(actorUserId: string) {
    const actor = await resolveOfficerContext(this.prisma, actorUserId);
    return this.prisma.surveillanceActivity.findMany({
      where: officeWhereForActor(actor),
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: {
        office: { select: { id: true, nameEn: true, level: true, subcityCode: true } },
        market: { select: { id: true, nameEn: true } },
        assignedOfficer: { select: { id: true, fullName: true } },
        _count: { select: { inspections: true, correctiveActions: true } },
      },
    });
  }

  async createActivity(actorUserId: string, dto: CreateActivityDto) {
    const actor = await resolveOfficerContext(this.prisma, actorUserId);
    if (!actor.officeId) throw new ForbiddenException({ code: 'NO_OFFICE', message: 'Officer has no active office.' });

    const count = await this.prisma.surveillanceActivity.count();
    const year = new Date().getFullYear();
    const referenceNumber = `MS-${year}-${String(count + 1).padStart(5, '0')}`;

    return this.prisma.$transaction(async (tx) => {
      const activity = await tx.surveillanceActivity.create({
        data: {
          referenceNumber,
          title: dto.title.trim(),
          sector: dto.sector.trim(),
          location: dto.location.trim(),
          officeId: actor.officeId!,
          marketId: dto.marketId || null,
          createdById: actorUserId,
          assignedOfficerId: dto.assignedOfficerId || actorUserId,
          scheduledDate: new Date(dto.scheduledDate),
          notes: dto.notes?.trim() || null,
        },
        include: { office: { select: { id: true, nameEn: true } }, market: { select: { id: true, nameEn: true } } },
      });
      await logSurveillanceAudit(tx, 'ACTIVITY', activity.id, actorUserId, 'ACTIVITY_CREATED', activity.title);
      return activity;
    });
  }

  async updateActivity(actorUserId: string, id: string, dto: UpdateActivityDto) {
    const actor = await resolveOfficerContext(this.prisma, actorUserId);
    const existing = await this.prisma.surveillanceActivity.findUnique({ where: { id }, include: { office: true } });
    if (!existing) throw new NotFoundException({ code: 'ACTIVITY_NOT_FOUND', message: 'Surveillance activity not found.' });
    assertOfficerJurisdiction(actor, existing.office);

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.surveillanceActivity.update({
        where: { id },
        data: {
          ...(dto.status ? { status: dto.status } : {}),
          ...(dto.status === SurveillanceStatus.COMPLETED ? { completedDate: new Date() } : {}),
          ...(dto.assignedOfficerId !== undefined ? { assignedOfficerId: dto.assignedOfficerId || null } : {}),
          ...(dto.notes !== undefined ? { notes: dto.notes.trim() } : {}),
        },
      });
      await logSurveillanceAudit(tx, 'ACTIVITY', id, actorUserId, 'ACTIVITY_UPDATED', dto.status || 'updated');
      return updated;
    });
  }

  async listInspections(actorUserId: string) {
    const actor = await resolveOfficerContext(this.prisma, actorUserId);
    return this.prisma.inspection.findMany({
      where: officeWhereForActor(actor),
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: {
        office: { select: { id: true, nameEn: true, level: true } },
        leadInspector: { select: { id: true, fullName: true } },
        merchant: { select: { id: true, tradeName: true, registrationNumber: true } },
        surveillanceActivity: { select: { id: true, referenceNumber: true, title: true } },
        anonymousReport: { select: { id: true, referenceNumber: true, category: true } },
        findings: true,
        correctiveActions: true,
        enforcementActions: true,
      },
    });
  }

  async createInspection(actorUserId: string, dto: CreateSurveillanceInspectionDto) {
    const actor = await resolveOfficerContext(this.prisma, actorUserId);
    if (!actor.officeId) throw new ForbiddenException({ code: 'NO_OFFICE', message: 'Officer has no active office.' });

    let tipId: string | null = null;
    if (dto.tipReference) {
      const tip = await this.prisma.anonymousReport.findFirst({
        where: { OR: [{ referenceNumber: dto.tipReference }, { id: dto.tipReference }] },
        include: { destinationOffice: true },
      });
      if (!tip) throw new NotFoundException({ code: 'TIP_NOT_FOUND', message: 'Tip not found.' });
      assertOfficerJurisdiction(actor, tip.destinationOffice);
      tipId = tip.id;
    }

    return this.prisma.$transaction(async (tx) => {
      const inspection = await tx.inspection.create({
        data: {
          surveillanceActivityId: dto.surveillanceActivityId || null,
          anonymousReportId: tipId,
          merchantId: dto.merchantId || null,
          followUpOfInspectionId: dto.followUpOfInspectionId || null,
          officeId: actor.officeId!,
          leadInspectorId: dto.leadInspectorId || actorUserId,
          inspectionDate: new Date(dto.inspectionDate),
          locationName: dto.locationName.trim(),
          inspectionType: dto.inspectionType.trim(),
          unregisteredBusinessName: dto.unregisteredBusinessName?.trim() || null,
          businessOwnerName: dto.businessOwnerName?.trim() || null,
          tinNumber: dto.tinNumber?.trim() || null,
          businessSector: dto.businessSector?.trim() || null,
          summary: dto.summary.trim(),
          status: InspectionWorkflowStatus.SCHEDULED,
        },
      });
      if (tipId) {
        await tx.anonymousReport.update({ where: { id: tipId }, data: { status: 'follow_up_planned' } });
        await tx.anonymousReportAuditLog.create({
          data: {
            reportId: tipId,
            actionCode: 'INSPECTION_CREATED',
            newStatus: 'follow_up_planned',
            internalNotes: `Standalone inspection ${inspection.id} scheduled by officer ${actorUserId}.`,
          },
        });
      }
      await logSurveillanceAudit(tx, 'INSPECTION', inspection.id, actorUserId, 'INSPECTION_CREATED', inspection.inspectionType);
      return inspection;
    });
  }

  async submitChecklist(actorUserId: string, inspectionId: string, dto: SubmitChecklistDto) {
    const actor = await resolveOfficerContext(this.prisma, actorUserId);
    const inspection = await this.prisma.inspection.findUnique({ where: { id: inspectionId }, include: { office: true } });
    if (!inspection) throw new NotFoundException({ code: 'INSPECTION_NOT_FOUND', message: 'Inspection not found.' });
    assertOfficerJurisdiction(actor, inspection.office);
    if (inspection.status === InspectionWorkflowStatus.APPROVED || inspection.status === InspectionWorkflowStatus.CLOSED) {
      throw new BadRequestException({ code: 'INSPECTION_LOCKED', message: 'Approved or closed inspections cannot be edited.' });
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.inspectionFinding.deleteMany({ where: { inspectionId } });
      for (const item of dto.items) {
        await tx.inspectionFinding.create({
          data: {
            inspectionId,
            criterionCode: item.criterionCode,
            criterionLabel: item.criterionLabel,
            checklistStatus: item.checklistStatus,
            violationCategory: item.violationCategory || null,
            metricName: item.criterionLabel,
            nominalValue: item.nominalValue ?? null,
            measuredValue: item.measuredValue ?? null,
            unit: item.unit || null,
            isViolation: item.checklistStatus === ChecklistStatus.NON_COMPLIANT,
            evidenceRef: item.evidenceRef || null,
            inspectorRemarks: item.inspectorRemarks || null,
            notes: item.inspectorRemarks || null,
          },
        });
      }
      const updated = await tx.inspection.update({
        where: { id: inspectionId },
        data: {
          status: InspectionWorkflowStatus.SUBMITTED,
          overallResult: dto.overallResult,
          actionTaken: dto.actionTaken?.trim() || inspection.actionTaken,
          completedAt: new Date(),
        },
        include: { findings: true },
      });
      await logSurveillanceAudit(tx, 'INSPECTION', inspectionId, actorUserId, 'CHECKLIST_SUBMITTED', dto.overallResult);
      return updated;
    });
  }

  async reviewInspection(actorUserId: string, inspectionId: string, dto: ReviewInspectionDto) {
    const actor = await resolveOfficerContext(this.prisma, actorUserId);
    if (!actor.govRole || !SUPERVISOR_ROLES.includes(actor.govRole)) {
      throw new ForbiddenException({ code: 'SUPERVISOR_REQUIRED', message: 'Only supervisors can approve or return inspections.' });
    }
    const inspection = await this.prisma.inspection.findUnique({ where: { id: inspectionId }, include: { office: true } });
    if (!inspection) throw new NotFoundException({ code: 'INSPECTION_NOT_FOUND', message: 'Inspection not found.' });
    assertOfficerJurisdiction(actor, inspection.office);

    const nextStatus = dto.approved ? InspectionWorkflowStatus.APPROVED : InspectionWorkflowStatus.RETURNED;
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.inspection.update({
        where: { id: inspectionId },
        data: {
          status: nextStatus,
          supervisorId: actorUserId,
          supervisorRemarks: dto.remarks?.trim() || null,
          supervisorDecisionAt: new Date(),
        },
      });
      await logSurveillanceAudit(tx, 'INSPECTION', inspectionId, actorUserId, dto.approved ? 'INSPECTION_APPROVED' : 'INSPECTION_RETURNED', dto.remarks);
      return updated;
    });
  }

  async listCorrectiveActions(actorUserId: string) {
    const actor = await resolveOfficerContext(this.prisma, actorUserId);
    const scope = officeWhereForActor(actor);
    return this.prisma.correctiveAction.findMany({
      where: { OR: [{ inspection: scope }, { surveillanceActivity: scope }, { assignedOfficerId: actorUserId }] },
      orderBy: { deadline: 'asc' },
      take: 200,
      include: {
        inspection: { select: { id: true, locationName: true, unregisteredBusinessName: true } },
        merchant: { select: { id: true, tradeName: true } },
        assignedOfficer: { select: { id: true, fullName: true } },
        followUps: { orderBy: { checkedAt: 'desc' } },
      },
    });
  }

  async createCorrectiveAction(actorUserId: string, dto: CreateCorrectiveActionDto) {
    await resolveOfficerContext(this.prisma, actorUserId);
    return this.prisma.$transaction(async (tx) => {
      const action = await tx.correctiveAction.create({
        data: {
          inspectionId: dto.inspectionId || null,
          surveillanceActivityId: dto.surveillanceActivityId || null,
          caseId: dto.caseId || null,
          merchantId: dto.merchantId || null,
          assignedOfficerId: actorUserId,
          requiredAction: dto.requiredAction.trim(),
          deadline: new Date(dto.deadline),
        },
      });
      await logSurveillanceAudit(tx, 'CORRECTIVE_ACTION', action.id, actorUserId, 'CORRECTIVE_ACTION_ISSUED', action.requiredAction);
      return action;
    });
  }

  async verifyCorrectiveAction(actorUserId: string, id: string, dto: VerifyCorrectiveActionDto) {
    await resolveOfficerContext(this.prisma, actorUserId);
    const existing = await this.prisma.correctiveAction.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException({ code: 'CORRECTIVE_ACTION_NOT_FOUND', message: 'Corrective action not found.' });
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.correctiveAction.update({
        where: { id },
        data: {
          status: dto.status,
          verifiedById: actorUserId,
          verifiedAt: new Date(),
          ...(dto.status === CorrectiveActionStatus.CLOSED ? { closedAt: new Date() } : {}),
          ...(dto.verificationNotes !== undefined ? { verificationNotes: dto.verificationNotes.trim() } : {}),
          ...(dto.businessResponse !== undefined ? { businessResponse: dto.businessResponse.trim() } : {}),
        },
      });
      await logSurveillanceAudit(tx, 'CORRECTIVE_ACTION', id, actorUserId, 'CORRECTIVE_ACTION_VERIFIED', dto.status);
      return updated;
    });
  }

  async recordFollowUp(actorUserId: string, correctiveActionId: string, dto: RecordFollowUpDto) {
    const actor = await resolveOfficerContext(this.prisma, actorUserId);
    const ca = await this.prisma.correctiveAction.findUnique({ where: { id: correctiveActionId }, include: { inspection: true } });
    if (!ca) throw new NotFoundException({ code: 'CORRECTIVE_ACTION_NOT_FOUND', message: 'Corrective action not found.' });
    const inspId = dto.followUpInspectionId || ca.inspectionId;
    if (!inspId) throw new BadRequestException({ code: 'INSPECTION_REQUIRED', message: 'An inspection reference is required for follow-up.' });

    return this.prisma.$transaction(async (tx) => {
      const followUp = await tx.inspectionFollowUp.create({
        data: {
          correctiveActionId,
          inspectionId: inspId,
          inspectorId: actor.userId,
          outcome: dto.outcome.trim(),
          notes: dto.notes.trim(),
        },
      });
      await logSurveillanceAudit(tx, 'CORRECTIVE_ACTION', correctiveActionId, actorUserId, 'FOLLOW_UP_RECORDED', dto.outcome);
      return followUp;
    });
  }

  async listEnforcements(actorUserId: string) {
    const actor = await resolveOfficerContext(this.prisma, actorUserId);
    return this.prisma.enforcementAction.findMany({
      where: officeWhereForActor(actor),
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: {
        office: { select: { id: true, nameEn: true } },
        recommendedBy: { select: { id: true, fullName: true } },
        approvedBy: { select: { id: true, fullName: true } },
      },
    });
  }

  async recommendEnforcement(actorUserId: string, dto: RecommendEnforcementDto) {
    const actor = await resolveOfficerContext(this.prisma, actorUserId);
    if (!actor.officeId) throw new ForbiddenException({ code: 'NO_OFFICE', message: 'Officer has no active office.' });
    return this.prisma.$transaction(async (tx) => {
      const enforcement = await tx.enforcementAction.create({
        data: {
          inspectionId: dto.inspectionId || null,
          correctiveActionId: dto.correctiveActionId || null,
          caseId: dto.caseId || null,
          officeId: actor.officeId!,
          recommendedById: actorUserId,
          actionType: dto.actionType.trim(),
          statutoryBasis: dto.statutoryBasis?.trim() || null,
          details: dto.details.trim(),
        },
      });
      await logSurveillanceAudit(tx, 'ENFORCEMENT', enforcement.id, actorUserId, 'ENFORCEMENT_RECOMMENDED', enforcement.actionType);
      return enforcement;
    });
  }

  async decideEnforcement(actorUserId: string, id: string, dto: DecideEnforcementDto) {
    const actor = await resolveOfficerContext(this.prisma, actorUserId);
    if (!actor.govRole || !SUPERVISOR_ROLES.includes(actor.govRole)) {
      throw new ForbiddenException({ code: 'SUPERVISOR_REQUIRED', message: 'Only supervisors can approve or reject enforcement actions.' });
    }
    const existing = await this.prisma.enforcementAction.findUnique({ where: { id }, include: { office: true } });
    if (!existing) throw new NotFoundException({ code: 'ENFORCEMENT_NOT_FOUND', message: 'Enforcement action not found.' });
    assertOfficerJurisdiction(actor, existing.office);

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.enforcementAction.update({
        where: { id },
        data: {
          status: dto.status,
          approvedById: actorUserId,
          decisionNotes: dto.decisionNotes?.trim() || null,
          decidedAt: new Date(),
        },
      });
      await logSurveillanceAudit(tx, 'ENFORCEMENT', id, actorUserId, `ENFORCEMENT_${dto.status}`, dto.decisionNotes);
      return updated;
    });
  }
}
