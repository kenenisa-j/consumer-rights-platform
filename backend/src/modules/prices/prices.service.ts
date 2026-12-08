import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../lib/database/prisma.service';
import { resolveOfficerContext } from '../cases/government-cases.helpers';
import { officeWhereForActor } from '../surveillance/surveillance.helpers';
import { CreateProductDto, RecordPriceDto } from './dto/prices.dto';

@Injectable()
export class PricesService {
  constructor(private readonly prisma: PrismaService) {}

  async getPublicPrices(search?: string) {
    const products = await this.prisma.productReference.findMany({
      where: {
        isActive: true,
        ...(search
          ? {
              OR: [
                { nameEn: { contains: search, mode: 'insensitive' } },
                { nameAm: { contains: search, mode: 'insensitive' } },
                { category: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: { nameEn: 'asc' },
      include: {
        observations: {
          orderBy: { collectedAt: 'desc' },
          take: 25,
          include: {
            market: { select: { nameEn: true } },
            office: { select: { nameEn: true } },
          },
        },
      },
    });

    return products.map((p) => {
      const prices = p.observations.map((o) => Number(o.recordedPrice));
      const avgPrice = prices.length ? Math.round((prices.reduce((a, b) => a + b, 0) / prices.length) * 100) / 100 : null;
      return {
        id: p.id,
        code: p.code,
        nameEn: p.nameEn,
        nameAm: p.nameAm,
        category: p.category,
        unit: p.unit,
        averagePrice: avgPrice,
        observationCount: p.observations.length,
        observations: p.observations.map((o) => ({
          id: o.id,
          locationLabel: o.market?.nameEn || o.locationLabel,
          recordedPrice: Number(o.recordedPrice),
          currency: o.currency,
          isAvailable: o.isAvailable,
          sourceNote: o.sourceNote,
          officeName: o.office.nameEn,
          collectedAt: o.collectedAt.toISOString(),
        })),
      };
    });
  }

  async getGovernmentOverview(actorUserId: string) {
    const actor = await resolveOfficerContext(this.prisma, actorUserId);
    const scope = officeWhereForActor(actor);
    const [products, observations] = await Promise.all([
      this.prisma.productReference.findMany({ where: { isActive: true }, orderBy: { nameEn: 'asc' } }),
      this.prisma.marketPriceObservation.findMany({
        where: scope,
        orderBy: { collectedAt: 'desc' },
        take: 200,
        include: {
          product: { select: { nameEn: true, unit: true, category: true } },
          market: { select: { nameEn: true } },
          office: { select: { nameEn: true } },
          collector: { select: { fullName: true } },
        },
      }),
    ]);

    return {
      products,
      observations: observations.map((o) => ({
        id: o.id,
        productName: o.product.nameEn,
        unit: o.product.unit,
        category: o.product.category,
        locationLabel: o.market?.nameEn || o.locationLabel,
        recordedPrice: Number(o.recordedPrice),
        currency: o.currency,
        isAvailable: o.isAvailable,
        sourceNote: o.sourceNote,
        officeName: o.office.nameEn,
        collectorName: o.collector.fullName,
        collectedAt: o.collectedAt.toISOString(),
      })),
    };
  }

  async createProduct(actorUserId: string, dto: CreateProductDto) {
    await resolveOfficerContext(this.prisma, actorUserId);
    const existing = await this.prisma.productReference.findUnique({ where: { code: dto.code.trim().toUpperCase() } });
    if (existing) throw new ConflictException({ code: 'PRODUCT_EXISTS', message: 'Product code already exists.' });
    return this.prisma.productReference.create({
      data: {
        code: dto.code.trim().toUpperCase(),
        nameEn: dto.nameEn.trim(),
        nameAm: dto.nameAm.trim(),
        category: dto.category.trim(),
        unit: dto.unit.trim(),
        isBasicGood: dto.isBasicGood ?? true,
      },
    });
  }

  async recordObservation(actorUserId: string, dto: RecordPriceDto) {
    const actor = await resolveOfficerContext(this.prisma, actorUserId);
    if (!actor.officeId) throw new ForbiddenException({ code: 'NO_OFFICE', message: 'Officer has no active office.' });
    const product = await this.prisma.productReference.findUnique({ where: { id: dto.productId } });
    if (!product) throw new NotFoundException({ code: 'PRODUCT_NOT_FOUND', message: 'Product not found.' });

    return this.prisma.marketPriceObservation.create({
      data: {
        productId: dto.productId,
        marketId: dto.marketId || null,
        merchantId: dto.merchantId || null,
        officeId: actor.officeId,
        collectorId: actorUserId,
        locationLabel: dto.locationLabel.trim(),
        recordedPrice: dto.recordedPrice,
        isAvailable: dto.isAvailable ?? true,
        sourceNote: dto.sourceNote.trim(),
      },
    });
  }
}
