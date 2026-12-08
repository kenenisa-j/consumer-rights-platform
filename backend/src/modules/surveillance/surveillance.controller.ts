import { Body, Controller, Get, Param, Patch, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { RequirePermission } from '../../lib/common/decorators/require-permission.decorator';
import { SurveillanceService } from './surveillance.service';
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

type Authed = Request & { user: { id: string } };

@Controller('government/surveillance')
export class SurveillanceController {
  constructor(private readonly surveillance: SurveillanceService) {}

  @Get('reports')
  @RequirePermission('surveillance:read')
  getReport(@Req() req: Authed) {
    return this.surveillance.getReport(req.user.id);
  }

  @Get('activities')
  @RequirePermission('surveillance:read')
  listActivities(@Req() req: Authed) {
    return this.surveillance.listActivities(req.user.id);
  }

  @Post('activities')
  @RequirePermission('surveillance:manage')
  createActivity(@Req() req: Authed, @Body() dto: CreateActivityDto) {
    return this.surveillance.createActivity(req.user.id, dto);
  }

  @Patch('activities/:id')
  @RequirePermission('surveillance:manage')
  updateActivity(@Req() req: Authed, @Param('id') id: string, @Body() dto: UpdateActivityDto) {
    return this.surveillance.updateActivity(req.user.id, id, dto);
  }

  @Get('inspections')
  @RequirePermission('surveillance:read')
  listInspections(@Req() req: Authed) {
    return this.surveillance.listInspections(req.user.id);
  }

  @Post('inspections')
  @RequirePermission('surveillance:manage')
  createInspection(@Req() req: Authed, @Body() dto: CreateSurveillanceInspectionDto) {
    return this.surveillance.createInspection(req.user.id, dto);
  }

  @Post('inspections/:id/checklist')
  @RequirePermission('surveillance:manage')
  submitChecklist(@Req() req: Authed, @Param('id') id: string, @Body() dto: SubmitChecklistDto) {
    return this.surveillance.submitChecklist(req.user.id, id, dto);
  }

  @Post('inspections/:id/review')
  @RequirePermission('surveillance:approve')
  reviewInspection(@Req() req: Authed, @Param('id') id: string, @Body() dto: ReviewInspectionDto) {
    return this.surveillance.reviewInspection(req.user.id, id, dto);
  }

  @Get('corrective-actions')
  @RequirePermission('surveillance:read')
  listCorrectiveActions(@Req() req: Authed) {
    return this.surveillance.listCorrectiveActions(req.user.id);
  }

  @Post('corrective-actions')
  @RequirePermission('surveillance:manage')
  createCorrectiveAction(@Req() req: Authed, @Body() dto: CreateCorrectiveActionDto) {
    return this.surveillance.createCorrectiveAction(req.user.id, dto);
  }

  @Patch('corrective-actions/:id')
  @RequirePermission('surveillance:manage')
  verifyCorrectiveAction(@Req() req: Authed, @Param('id') id: string, @Body() dto: VerifyCorrectiveActionDto) {
    return this.surveillance.verifyCorrectiveAction(req.user.id, id, dto);
  }

  @Post('corrective-actions/:id/follow-up')
  @RequirePermission('surveillance:manage')
  recordFollowUp(@Req() req: Authed, @Param('id') id: string, @Body() dto: RecordFollowUpDto) {
    return this.surveillance.recordFollowUp(req.user.id, id, dto);
  }

  @Get('enforcements')
  @RequirePermission('surveillance:read')
  listEnforcements(@Req() req: Authed) {
    return this.surveillance.listEnforcements(req.user.id);
  }

  @Post('enforcements')
  @RequirePermission('enforcement:recommend')
  recommendEnforcement(@Req() req: Authed, @Body() dto: RecommendEnforcementDto) {
    return this.surveillance.recommendEnforcement(req.user.id, dto);
  }

  @Post('enforcements/:id/decide')
  @RequirePermission('enforcement:approve')
  decideEnforcement(@Req() req: Authed, @Param('id') id: string, @Body() dto: DecideEnforcementDto) {
    return this.surveillance.decideEnforcement(req.user.id, id, dto);
  }
}
