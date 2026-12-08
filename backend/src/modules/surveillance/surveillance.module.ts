import { Module } from '@nestjs/common';
import { PrismaModule } from '../../lib/database/prisma.module';
import { SurveillanceController } from './surveillance.controller';
import { SurveillanceService } from './surveillance.service';

@Module({
  imports: [PrismaModule],
  controllers: [SurveillanceController],
  providers: [SurveillanceService],
  exports: [SurveillanceService],
})
export class SurveillanceModule {}
