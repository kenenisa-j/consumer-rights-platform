import { ForbiddenException } from '@nestjs/common';
import { OfficeLevel, Prisma, RoleCode } from '@prisma/client';
import { PrismaService } from '../../lib/database/prisma.service';
import { QueryMerchantDto } from './dto/query-merchant.dto';

export const GOV_ROLES: RoleCode[] = [
  RoleCode.SYSTEM_SUPERADMIN,
  RoleCode.BUREAU_ADMIN,
  RoleCode.BUREAU_OFFICER,
  RoleCode.SUBCITY_COORDINATOR,
  RoleCode.WOREDA_ADMIN,
  RoleCode.WOREDA_OFFICER,
];

export interface MerchantActorContext {
  userId: string;
  govRole: RoleCode | null;
  officeId: string | null;
  level: OfficeLevel | null;
  subcityCode: string | null;
}

export async function getMerchantActorContext(
  prisma: PrismaService,
  actorUserId: string,
): Promise<MerchantActorContext> {
  const actor = await prisma.user.findUnique({
    where: { id: actorUserId },
    include: {
      roles: { include: { role: true } },
      offices: { where: { isActive: true }, include: { office: true }, take: 1 },
    },
  });
  if (!actor) throw new ForbiddenException({ code: 'ACTOR_NOT_FOUND', message: 'Actor user not found.' });

  const userRoleCodes = actor.roles.map((r) => r.role.code as RoleCode);
  const govRole = userRoleCodes.find((code) => GOV_ROLES.includes(code)) || null;
  const office = actor.offices[0]?.office || null;

  return {
    userId: actor.id,
    govRole,
    officeId: office?.id || null,
    level: office?.level || null,
    subcityCode: office?.subcityCode || null,
  };
}

function isCityWideReadActor(actor: MerchantActorContext): boolean {
  return (
    actor.govRole === RoleCode.SYSTEM_SUPERADMIN ||
    actor.govRole === RoleCode.BUREAU_ADMIN ||
    actor.govRole === RoleCode.BUREAU_OFFICER ||
    actor.level === OfficeLevel.CITY_BUREAU
  );
}

export function applyMerchantReadScope(
  actor: MerchantActorContext,
  query: QueryMerchantDto,
  where: Prisma.MerchantWhereInput,
): void {
  if (!actor.govRole) {
    throw new ForbiddenException({
      code: 'UNAUTHORIZED_MERCHANT_READ',
      message: 'You do not have administrative jurisdiction to read merchants.',
    });
  }

  if (isCityWideReadActor(actor)) {
    if (query.woredaOfficeId) where.woredaOfficeId = query.woredaOfficeId;
    if (query.subcityCode) where.woredaOffice = { subcityCode: query.subcityCode };
    return;
  }

  if (actor.level === OfficeLevel.SUBCITY) {
    where.woredaOffice = { subcityCode: actor.subcityCode! };
    if (query.woredaOfficeId) where.woredaOfficeId = query.woredaOfficeId;
    return;
  }

  if (actor.level === OfficeLevel.WOREDA) {
    where.woredaOfficeId = actor.officeId!;
    return;
  }

  throw new ForbiddenException({
    code: 'UNAUTHORIZED_MERCHANT_READ',
    message: 'You do not have administrative jurisdiction to read merchants.',
  });
}

export function assertMerchantReadJurisdiction(
  actor: MerchantActorContext,
  woredaOffice: { id: string; subcityCode?: string | null },
): void {
  if (!actor.govRole) {
    throw new ForbiddenException({
      code: 'UNAUTHORIZED_MERCHANT_READ',
      message: 'You do not have administrative jurisdiction to read merchants.',
    });
  }

  if (isCityWideReadActor(actor)) return;

  if (actor.level === OfficeLevel.SUBCITY) {
    if (actor.subcityCode && woredaOffice.subcityCode === actor.subcityCode) return;
    throw new ForbiddenException({
      code: 'OUTSIDE_SUBCITY_JURISDICTION',
      message: 'Sub-City officers can only view merchants within their Sub-City.',
    });
  }

  if (actor.level === OfficeLevel.WOREDA) {
    if (actor.officeId === woredaOffice.id) return;
    throw new ForbiddenException({
      code: 'OUTSIDE_WOREDA_JURISDICTION',
      message: 'Woreda officers can only view merchants in their specific Woreda.',
    });
  }

  throw new ForbiddenException({
    code: 'UNAUTHORIZED_MERCHANT_READ',
    message: 'You do not have administrative jurisdiction to read merchants.',
  });
}

export function assertMerchantManageJurisdiction(
  actor: MerchantActorContext,
  woredaOffice: { id: string; subcityCode?: string | null },
): void {
  if (actor.govRole === RoleCode.SYSTEM_SUPERADMIN || actor.govRole === RoleCode.BUREAU_ADMIN) return;

  if (actor.level === OfficeLevel.SUBCITY) {
    if (actor.subcityCode && woredaOffice.subcityCode === actor.subcityCode) return;
    throw new ForbiddenException({
      code: 'OUTSIDE_SUBCITY_JURISDICTION',
      message: 'Sub-City coordinators can only manage merchants within their Sub-City.',
    });
  }

  if (actor.level === OfficeLevel.WOREDA) {
    if (actor.officeId === woredaOffice.id) return;
    throw new ForbiddenException({
      code: 'OUTSIDE_WOREDA_JURISDICTION',
      message: 'Woreda administrators can only manage merchants in their specific Woreda.',
    });
  }

  throw new ForbiddenException({
    code: 'UNAUTHORIZED_MERCHANT_MANAGEMENT',
    message: 'You do not have administrative jurisdiction to manage merchants.',
  });
}
