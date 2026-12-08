import { ForbiddenException, Injectable } from '@nestjs/common';
import { OfferStatus, OfficeLevel, RoleCode } from '@prisma/client';
import { PrismaService } from '../../lib/database/prisma.service';
import { resolveOfficerContext } from '../cases/government-cases.helpers';
import { officeWhereForActor } from '../surveillance/surveillance.helpers';
import { CreateGoalDto, CreateIndicatorDto, SubmitSurveyDto } from './dto/planning.dto';

@Injectable()
export class PlanningService {
  constructor(private readonly prisma: PrismaService) {}

  async getPlanningAndKpis(actorUserId: string) {
    const actor = await resolveOfficerContext(this.prisma, actorUserId);
    const scope = officeWhereForActor(actor);
    const caseScope =
      actor.govRole === RoleCode.SYSTEM_SUPERADMIN || actor.level === OfficeLevel.CITY_BUREAU
        ? {}
        : actor.level === OfficeLevel.SUBCITY
          ? { currentOffice: { subcityCode: actor.subcityCode || undefined } }
          : { currentOfficeId: actor.officeId || '__NONE__' };

    const [goals, cases, tips, inspections, violations, actions, acceptedOffers, campaigns, trainings, associations, prices, surveys] =
      await Promise.all([
        this.prisma.strategicGoal.findMany({
          orderBy: { createdAt: 'desc' },
          include: { indicators: { where: scope, include: { office: { select: { nameEn: true } } } } },
        }),
        this.prisma.case.findMany({ where: caseScope, select: { status: true } }),
        this.prisma.anonymousReport.findMany({
          where:
            actor.govRole === RoleCode.SYSTEM_SUPERADMIN || actor.level === OfficeLevel.CITY_BUREAU
              ? {}
              : actor.level === OfficeLevel.SUBCITY
                ? { destinationOffice: { subcityCode: actor.subcityCode || undefined } }
                : { destinationOfficeId: actor.officeId || '__NONE__' },
          select: { status: true },
        }),
        this.prisma.inspection.count({ where: scope }),
        this.prisma.inspectionFinding.count({ where: { inspection: scope, isViolation: true } }),
        this.prisma.correctiveAction.count({ where: { OR: [{ inspection: scope }, { surveillanceActivity: scope }] } }),
        this.prisma.settlementOffer.findMany({
          where: { status: OfferStatus.ACCEPTED, case: caseScope },
          select: { refundAmount: true },
        }),
        this.prisma.awarenessCampaign.findMany({ where: scope, select: { reachedCount: true } }),
        this.prisma.trainingSession.count({ where: scope }),
        this.prisma.consumerAssociation.count({ where: scope }),
        this.prisma.marketPriceObservation.count({ where: scope }),
        this.prisma.satisfactionSurvey.findMany({
          where: actor.govRole === RoleCode.SYSTEM_SUPERADMIN || actor.level === OfficeLevel.CITY_BUREAU ? {} : { officeId: actor.officeId || undefined },
          select: { overallRating: true, timelyRating: true, respectfulRating: true, problemResolved: true, receivedResponse: true },
        }),
      ]);

    const resolvedCases = cases.filter((c) => c.status === 'RESOLVED_MUTUALLY' || c.status === 'RESOLVED_ADMINISTRATIVE_ORDER').length;
    const referredCases = cases.filter((c) => c.status === 'COURT_REFERRAL_ISSUED').length;
    const refundTotalEtb = acceptedOffers.reduce((s, o) => s + Number(o.refundAmount || 0), 0);
    const consumersReached = campaigns.reduce((s, c) => s + c.reachedCount, 0);
    const avgSatisfaction = surveys.length
      ? Math.round((surveys.reduce((s, x) => s + x.overallRating, 0) / surveys.length) * 10) / 10
      : null;

    return {
      liveKpis: {
        complaintsReceived: cases.length,
        complaintsResolved: resolvedCases,
        complaintsReferred: referredCases,
        tipsReceived: tips.length,
        businessesInspected: inspections,
        violationsIdentified: violations,
        correctiveActionsIssued: actions,
        refundTotalEtb,
        consumersReached,
        trainingSessions: trainings,
        associationsSupported: associations,
        marketPricesCollected: prices,
        surveyCount: surveys.length,
        averageSatisfactionRating: avgSatisfaction,
      },
      goals: goals.map((g) => ({
        ...g,
        indicators: g.indicators.map((ind) => ({
          ...ind,
          baseline: Number(ind.baseline),
          annualTarget: Number(ind.annualTarget),
          monthlyTarget: Number(ind.monthlyTarget),
          actualValue: Number(ind.actualValue),
          performancePercent:
            Number(ind.monthlyTarget) > 0 ? Math.round((Number(ind.actualValue) / Number(ind.monthlyTarget)) * 100) : 0,
        })),
      })),
    };
  }

  async createGoal(actorUserId: string, dto: CreateGoalDto) {
    await resolveOfficerContext(this.prisma, actorUserId);
    return this.prisma.strategicGoal.create({
      data: { title: dto.title.trim(), fiscalYear: dto.fiscalYear.trim(), description: dto.description.trim() },
    });
  }

  async createIndicator(actorUserId: string, dto: CreateIndicatorDto) {
    const actor = await resolveOfficerContext(this.prisma, actorUserId);
    if (!actor.officeId) throw new ForbiddenException({ code: 'NO_OFFICE', message: 'Officer has no active office.' });
    return this.prisma.performanceIndicator.create({
      data: {
        goalId: dto.goalId,
        officeId: actor.officeId,
        name: dto.name.trim(),
        unit: dto.unit.trim(),
        baseline: dto.baseline,
        annualTarget: dto.annualTarget,
        monthlyTarget: dto.monthlyTarget,
        actualValue: dto.actualValue ?? 0,
        reportingPeriod: dto.reportingPeriod.trim(),
        challenges: dto.challenges?.trim() || null,
        correctiveAction: dto.correctiveAction?.trim() || null,
      },
    });
  }

  async submitSurvey(userId: string, dto: SubmitSurveyDto) {
    return this.prisma.satisfactionSurvey.create({
      data: {
        caseId: dto.caseId || null,
        officeId: dto.officeId || null,
        respondentUserId: userId,
        receivedResponse: dto.receivedResponse ?? true,
        problemResolved: dto.problemResolved ?? true,
        timelyRating: dto.timelyRating,
        respectfulRating: dto.respectfulRating,
        overallRating: dto.overallRating,
        comments: dto.comments?.trim() || null,
      },
    });
  }
}
