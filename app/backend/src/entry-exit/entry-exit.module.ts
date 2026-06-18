import { Module } from '@nestjs/common'
import { EntryExitService } from './entry-exit.service'
import { EntryExitController } from './entry-exit.controller'
import { AttendanceModule } from '../attendance/attendance.module'

@Module({
  imports: [AttendanceModule],
  providers: [EntryExitService],
  controllers: [EntryExitController],
  exports: [EntryExitService],
})
export class EntryExitModule {}
