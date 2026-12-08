import { Module } from '@nestjs/common';
import { PrismaModule } from '../../lib/database/prisma.module';
import { DirectorateOpsController } from './directorate-ops.controller';
import { DirectorateOpsService } from './directorate-ops.service';

@Module({
  imports: [PrismaModule],
  controllers: [DirectorateOpsController],
  providers: [DirectorateOpsService],
  exports: [DirectorateOpsService],
})
export class DirectorateOpsModule {}
