import { Body, Controller, Get, Param, Patch, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { Public } from '../../lib/common/decorators/public.decorator';
import { RequirePermission } from '../../lib/common/decorators/require-permission.decorator';
import { DirectorateOpsService } from './directorate-ops.service';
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

type Authed = Request & { user: { id: string } };

@Controller()
export class DirectorateOpsController {
  constructor(private readonly ops: DirectorateOpsService) {}

  @Public()
  @Get('public/community')
  getPublicCommunity() {
    return this.ops.getPublicAssociationsAndAwareness();
  }

  @Get('government/associations')
  @RequirePermission('associations:read')
  listAssociations(@Req() req: Authed) {
    return this.ops.listAssociations(req.user.id);
  }

  @Post('government/associations')
  @RequirePermission('associations:manage')
  createAssociation(@Req() req: Authed, @Body() dto: CreateAssociationDto) {
    return this.ops.createAssociation(req.user.id, dto);
  }

  @Post('government/associations/:id/activities')
  @RequirePermission('associations:manage')
  addAssociationActivity(@Req() req: Authed, @Param('id') id: string, @Body() dto: AddAssociationActivityDto) {
    return this.ops.addAssociationActivity(req.user.id, id, dto);
  }

  @Get('government/awareness')
  @RequirePermission('awareness:read')
  listAwareness(@Req() req: Authed) {
    return this.ops.listAwareness(req.user.id);
  }

  @Post('government/awareness/campaigns')
  @RequirePermission('awareness:manage')
  createCampaign(@Req() req: Authed, @Body() dto: CreateCampaignDto) {
    return this.ops.createCampaign(req.user.id, dto);
  }

  @Post('government/awareness/trainings')
  @RequirePermission('awareness:manage')
  createTraining(@Req() req: Authed, @Body() dto: CreateTrainingDto) {
    return this.ops.createTraining(req.user.id, dto);
  }

  @Get('government/stakeholders')
  @RequirePermission('stakeholders:read')
  listStakeholders(@Req() req: Authed) {
    return this.ops.listStakeholdersAndReferrals(req.user.id);
  }

  @Post('government/stakeholders/organizations')
  @RequirePermission('stakeholders:manage')
  createStakeholder(@Req() req: Authed, @Body() dto: CreateStakeholderDto) {
    return this.ops.createStakeholder(req.user.id, dto);
  }

  @Post('government/stakeholders/referrals')
  @RequirePermission('stakeholders:manage')
  createReferral(@Req() req: Authed, @Body() dto: CreateReferralDto) {
    return this.ops.createReferral(req.user.id, dto);
  }

  @Patch('government/stakeholders/referrals/:id')
  @RequirePermission('stakeholders:manage')
  updateReferral(@Req() req: Authed, @Param('id') id: string, @Body() dto: UpdateReferralDto) {
    return this.ops.updateReferral(req.user.id, id, dto);
  }

  @Get('government/research')
  @RequirePermission('research:read')
  listResearch(@Req() req: Authed) {
    return this.ops.listResearchAndKnowledge(req.user.id);
  }

  @Post('government/research/projects')
  @RequirePermission('research:manage')
  createResearch(@Req() req: Authed, @Body() dto: CreateResearchDto) {
    return this.ops.createResearch(req.user.id, dto);
  }

  @Post('government/research/documents')
  @RequirePermission('research:manage')
  createKnowledgeDoc(@Req() req: Authed, @Body() dto: CreateKnowledgeDocDto) {
    return this.ops.createKnowledgeDoc(req.user.id, dto);
  }
}
