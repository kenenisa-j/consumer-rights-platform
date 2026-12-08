import { Body, Controller, Get, Post, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { Public } from '../../lib/common/decorators/public.decorator';
import { RequirePermission } from '../../lib/common/decorators/require-permission.decorator';
import { PricesService } from './prices.service';
import { CreateProductDto, RecordPriceDto } from './dto/prices.dto';

type Authed = Request & { user: { id: string } };

@Controller()
export class PricesController {
  constructor(private readonly prices: PricesService) {}

  @Public()
  @Get('prices/public')
  getPublicPrices(@Query('search') search?: string) {
    return this.prices.getPublicPrices(search);
  }

  @Get('government/prices')
  @RequirePermission('prices:read')
  getGovernmentOverview(@Req() req: Authed) {
    return this.prices.getGovernmentOverview(req.user.id);
  }

  @Post('government/prices/products')
  @RequirePermission('prices:manage')
  createProduct(@Req() req: Authed, @Body() dto: CreateProductDto) {
    return this.prices.createProduct(req.user.id, dto);
  }

  @Post('government/prices/observations')
  @RequirePermission('prices:manage')
  recordObservation(@Req() req: Authed, @Body() dto: RecordPriceDto) {
    return this.prices.recordObservation(req.user.id, dto);
  }
}
