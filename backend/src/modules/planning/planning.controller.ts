import { Body, Controller, Get, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { RequirePermission } from '../../lib/common/decorators/require-permission.decorator';
import { PlanningService } from './planning.service';
import { CreateGoalDto, CreateIndicatorDto, SubmitSurveyDto } from './dto/planning.dto';

type Authed = Request & { user: { id: string } };

@Controller()
export class PlanningController {
  constructor(private readonly planning: PlanningService) {}

  @Get('government/planning')
  @RequirePermission('planning:read')
  getPlanning(@Req() req: Authed) {
    return this.planning.getPlanningAndKpis(req.user.id);
  }

  @Post('government/planning/goals')
  @RequirePermission('planning:manage')
  createGoal(@Req() req: Authed, @Body() dto: CreateGoalDto) {
    return this.planning.createGoal(req.user.id, dto);
  }

  @Post('government/planning/indicators')
  @RequirePermission('planning:manage')
  createIndicator(@Req() req: Authed, @Body() dto: CreateIndicatorDto) {
    return this.planning.createIndicator(req.user.id, dto);
  }

  @Post('surveys')
  @RequirePermission('complaints.read.own')
  submitSurvey(@Req() req: Authed, @Body() dto: SubmitSurveyDto) {
    return this.planning.submitSurvey(req.user.id, dto);
  }
}
