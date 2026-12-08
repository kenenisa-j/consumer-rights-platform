import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../lib/database/prisma.service';
import { assertOfficerJurisdiction, resolveOfficerContext } from '../cases/government-cases.helpers';
import { officeWhereForActor } from '../surveillance/surveillance.helpers';
import {
  AddAssociationActivityDto,
  CreateAssociationDto,
  CreateCampaignDto,
  CreateKnowledgeDocDto,
  CreateReferralDto,
  CreateResearchDto,
  CreateStakeholderDto,
  CreateTrainingDto,
  UpdateReferralDto,
} from './dto/directorate-ops.dto';

@Injectable()
export class DirectorateOpsService {
  constructor(private readonly prisma: PrismaService) {}

  async getPublicAssociationsAndAwareness() {
    const [associations, campaigns, docs] = await Promise.all([
      this.prisma.consumerAssociation.findMany({
        where: { status: 'ACTIVE' },
        orderBy: { name: 'asc' },
        select: { id: true, name: true, address: true, contactPerson: true, memberCount: true, office: { select: { nameEn: true } } },
      }),
      this.prisma.awarenessCampaign.findMany({
        where: { status: 'ACTIVE' },
        orderBy: { startDate: 'desc' },
        take: 20,
        select: { id: true, title: true, channel: true, targetAudience: true, summary: true, materialUrl: true, startDate: true },
      }),
      this.prisma.knowledgeDocument.findMany({
        where: { isPublic: true },
        orderBy: { updatedAt: 'desc' },
        take: 30,
        select: { id: true, title: true, category: true, summary: true, version: true, updatedAt: true },
      }),
    ]);
    return { associations, campaigns, docs };
  }

  async listAssociations(actorUserId: string) {
    const actor = await resolveOfficerContext(this.prisma, actorUserId);
    return this.prisma.consumerAssociation.findMany({
      where: officeWhereForActor(actor),
      orderBy: { createdAt: 'desc' },
      include: { office: { select: { nameEn: true } }, members: true, activities: { orderBy: { activityDate: 'desc' } } },
    });
  }

  async createAssociation(actorUserId: string, dto: CreateAssociationDto) {
    const actor = await resolveOfficerContext(this.prisma, actorUserId);
    if (!actor.officeId) throw new ForbiddenException({ code: 'NO_OFFICE', message: 'Officer has no active office.' });
    return this.prisma.consumerAssociation.create({
      data: {
        name: dto.name.trim(),
        registrationNo: dto.registrationNo?.trim() || null,
        officeId: actor.officeId,
        contactPerson: dto.contactPerson.trim(),
        contactPhone: dto.contactPhone.trim(),
        address: dto.address.trim(),
        memberCount: dto.memberCount ?? 0,
      },
    });
  }

  async addAssociationActivity(actorUserId: string, associationId: string, dto: AddAssociationActivityDto) {
    const actor = await resolveOfficerContext(this.prisma, actorUserId);
    const assoc = await this.prisma.consumerAssociation.findUnique({ where: { id: associationId }, include: { office: true } });
    if (!assoc) throw new NotFoundException({ code: 'ASSOCIATION_NOT_FOUND', message: 'Association not found.' });
    assertOfficerJurisdiction(actor, assoc.office);
    return this.prisma.associationActivity.create({
      data: {
        associationId,
        kind: dto.kind.trim(),
        title: dto.title.trim(),
        details: dto.details.trim(),
        supportRequest: dto.supportRequest?.trim() || null,
        officerFeedback: dto.officerFeedback?.trim() || null,
        activityDate: new Date(dto.activityDate),
      },
    });
  }

  async listAwareness(actorUserId: string) {
    const actor = await resolveOfficerContext(this.prisma, actorUserId);
    const scope = officeWhereForActor(actor);
    const [campaigns, sessions] = await Promise.all([
      this.prisma.awarenessCampaign.findMany({ where: scope, orderBy: { startDate: 'desc' }, include: { office: { select: { nameEn: true } } } }),
      this.prisma.trainingSession.findMany({ where: scope, orderBy: { sessionDate: 'desc' }, include: { office: { select: { nameEn: true } }, facilitator: { select: { fullName: true } } } }),
    ]);
    return { campaigns, sessions };
  }

  async createCampaign(actorUserId: string, dto: CreateCampaignDto) {
    const actor = await resolveOfficerContext(this.prisma, actorUserId);
    if (!actor.officeId) throw new ForbiddenException({ code: 'NO_OFFICE', message: 'Officer has no active office.' });
    return this.prisma.awarenessCampaign.create({
      data: {
        title: dto.title.trim(),
        channel: dto.channel.trim(),
        targetAudience: dto.targetAudience.trim(),
        officeId: actor.officeId,
        createdById: actorUserId,
        summary: dto.summary.trim(),
        materialUrl: dto.materialUrl?.trim() || null,
        reachedCount: dto.reachedCount ?? 0,
        startDate: new Date(dto.startDate),
      },
    });
  }

  async createTraining(actorUserId: string, dto: CreateTrainingDto) {
    const actor = await resolveOfficerContext(this.prisma, actorUserId);
    if (!actor.officeId) throw new ForbiddenException({ code: 'NO_OFFICE', message: 'Officer has no active office.' });
    return this.prisma.trainingSession.create({
      data: {
        campaignId: dto.campaignId || null,
        officeId: actor.officeId,
        facilitatorId: actorUserId,
        title: dto.title.trim(),
        location: dto.location.trim(),
        topic: dto.topic.trim(),
        sessionDate: new Date(dto.sessionDate),
        attendanceCount: dto.attendanceCount ?? 0,
        feedbackSummary: dto.feedbackSummary?.trim() || null,
      },
    });
  }

  async listStakeholdersAndReferrals(actorUserId: string) {
    const actor = await resolveOfficerContext(this.prisma, actorUserId);
    const [organizations, referrals] = await Promise.all([
      this.prisma.stakeholderOrganization.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } }),
      this.prisma.stakeholderReferral.findMany({
        where: officeWhereForActor(actor),
        orderBy: { sentAt: 'desc' },
        include: { organization: { select: { name: true, sector: true } }, office: { select: { nameEn: true } } },
      }),
    ]);
    return { organizations, referrals };
  }

  async createStakeholder(actorUserId: string, dto: CreateStakeholderDto) {
    await resolveOfficerContext(this.prisma, actorUserId);
    return this.prisma.stakeholderOrganization.create({
      data: {
        name: dto.name.trim(),
        sector: dto.sector.trim(),
        contactName: dto.contactName.trim(),
        phone: dto.phone.trim(),
        email: dto.email?.trim() || null,
      },
    });
  }

  async createReferral(actorUserId: string, dto: CreateReferralDto) {
    const actor = await resolveOfficerContext(this.prisma, actorUserId);
    if (!actor.officeId) throw new ForbiddenException({ code: 'NO_OFFICE', message: 'Officer has no active office.' });
    return this.prisma.stakeholderReferral.create({
      data: {
        organizationId: dto.organizationId,
        officeId: actor.officeId,
        caseId: dto.caseId || null,
        inspectionId: dto.inspectionId || null,
        reason: dto.reason.trim(),
        documentsSent: dto.documentsSent?.trim() || null,
        followUpDate: dto.followUpDate ? new Date(dto.followUpDate) : null,
      },
    });
  }

  async updateReferral(actorUserId: string, id: string, dto: UpdateReferralDto) {
    const actor = await resolveOfficerContext(this.prisma, actorUserId);
    const ref = await this.prisma.stakeholderReferral.findUnique({ where: { id }, include: { office: true } });
    if (!ref) throw new NotFoundException({ code: 'REFERRAL_NOT_FOUND', message: 'Referral not found.' });
    assertOfficerJurisdiction(actor, ref.office);
    return this.prisma.stakeholderReferral.update({
      where: { id },
      data: {
        status: dto.status.trim(),
        ...(dto.responseReceived !== undefined ? { responseReceived: dto.responseReceived.trim() } : {}),
        ...(dto.finalOutcome !== undefined ? { finalOutcome: dto.finalOutcome.trim() } : {}),
      },
    });
  }

  async listResearchAndKnowledge(actorUserId: string) {
    await resolveOfficerContext(this.prisma, actorUserId);
    const [projects, documents] = await Promise.all([
      this.prisma.researchProject.findMany({ orderBy: { createdAt: 'desc' }, include: { leadUser: { select: { fullName: true } } } }),
      this.prisma.knowledgeDocument.findMany({ orderBy: { updatedAt: 'desc' }, include: { author: { select: { fullName: true } } } }),
    ]);
    return { projects, documents };
  }

  async createResearch(actorUserId: string, dto: CreateResearchDto) {
    await resolveOfficerContext(this.prisma, actorUserId);
    return this.prisma.researchProject.create({
      data: {
        title: dto.title.trim(),
        topic: dto.topic.trim(),
        leadUserId: actorUserId,
        findings: dto.findings?.trim() || null,
        recommendations: dto.recommendations?.trim() || null,
      },
    });
  }

  async createKnowledgeDoc(actorUserId: string, dto: CreateKnowledgeDocDto) {
    await resolveOfficerContext(this.prisma, actorUserId);
    return this.prisma.knowledgeDocument.create({
      data: {
        title: dto.title.trim(),
        category: dto.category.trim(),
        summary: dto.summary.trim(),
        contentBody: dto.contentBody.trim(),
        authorId: actorUserId,
        isPublic: dto.isPublic ?? false,
      },
    });
  }
}
