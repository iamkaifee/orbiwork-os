import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { ThrottlerModule } from '@nestjs/throttler'
import { ScheduleModule } from '@nestjs/schedule'
import { ServeStaticModule } from '@nestjs/serve-static'
import { join } from 'path'
import configuration from './config/configuration'
import { PrismaModule } from './prisma/prisma.module'
import { MailModule } from './mail/mail.module'
import { GatewayModule } from './gateway/gateway.module'
import { AuthModule } from './auth/auth.module'
import { UsersModule } from './users/users.module'
import { AttendanceModule } from './attendance/attendance.module'
import { EntryExitModule } from './entry-exit/entry-exit.module'
import { TasksModule } from './tasks/tasks.module'
import { LeavesModule } from './leaves/leaves.module'
import { NoticesModule } from './notices/notices.module'
import { DashboardModule } from './dashboard/dashboard.module'
import { ReportsModule } from './reports/reports.module'
import { UploadModule } from './upload/upload.module'
import { SchedulerModule } from './scheduler/scheduler.module'

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      envFilePath: ['.env'],
    }),
    ThrottlerModule.forRoot([
      { name: 'short', ttl: 1000, limit: 10 },
      { name: 'medium', ttl: 10000, limit: 50 },
      { name: 'long', ttl: 60000, limit: 200 },
    ]),
    ScheduleModule.forRoot(),
    ServeStaticModule.forRoot({
      rootPath: join(process.cwd(), 'uploads'),
      serveRoot: '/uploads',
    }),
    PrismaModule,
    MailModule,
    GatewayModule,
    AuthModule,
    UsersModule,
    AttendanceModule,
    EntryExitModule,
    TasksModule,
    LeavesModule,
    NoticesModule,
    DashboardModule,
    ReportsModule,
    UploadModule,
    SchedulerModule,
  ],
})
export class AppModule {}
