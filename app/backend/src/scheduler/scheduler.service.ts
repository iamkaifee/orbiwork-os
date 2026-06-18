import { Injectable, Logger } from '@nestjs/common'
import { Cron, CronExpression } from '@nestjs/schedule'
import { ConfigService } from '@nestjs/config'
import * as dayjs from 'dayjs'
import * as timezone from 'dayjs/plugin/timezone'
import * as utc from 'dayjs/plugin/utc'
import { PrismaService } from '../prisma/prisma.service'
import { EventsGateway } from '../gateway/events.gateway'

dayjs.extend(utc)
dayjs.extend(timezone)

@Injectable()
export class SchedulerService {
  private readonly logger = new Logger(SchedulerService.name)

  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
    private gateway: EventsGateway,
  ) {}

  // Every day at 8:00 PM — mark absent for employees who didn't check in
  @Cron('0 20 * * *', { timeZone: 'Asia/Dhaka' })
  async markAbsentEmployees() {
    const tz = this.config.get('office.timezone')
    const today = new Date(dayjs().tz(tz).format('YYYY-MM-DD'))

    this.logger.log('Running daily absent marking job...')

    const activeEmployees = await this.prisma.user.findMany({
      where: { status: 'ACTIVE', role: 'EMPLOYEE' },
      select: { id: true },
    })

    let markedCount = 0
    for (const emp of activeEmployees) {
      const existing = await this.prisma.attendance.findUnique({
        where: { userId_date: { userId: emp.id, date: today } },
      })

      if (!existing) {
        await this.prisma.attendance.create({
          data: { userId: emp.id, date: today, status: 'ABSENT' },
        })
        markedCount++
      }
    }

    this.logger.log(`Marked ${markedCount} employees as absent`)
    this.gateway.emitDashboardUpdate({ type: 'attendance:absent-marked', count: markedCount })
  }

  // Every 5 minutes — expire stale access codes
  @Cron('*/5 * * * *')
  async expireAccessCodes() {
    const result = await this.prisma.entryRequest.updateMany({
      where: {
        status: 'APPROVED',
        codeExpiresAt: { lt: new Date() },
      },
      data: { status: 'EXPIRED' },
    })

    if (result.count > 0) {
      this.logger.log(`Expired ${result.count} access codes`)
    }
  }

  // Every day at midnight — check for overdue tasks and notify
  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT, { timeZone: 'Asia/Dhaka' })
  async notifyOverdueTasks() {
    const overdue = await this.prisma.task.findMany({
      where: {
        status: { notIn: ['DONE', 'CANCELLED'] },
        dueDate: { lt: new Date() },
        assignedToId: { not: null },
      },
      include: {
        assignedTo: { select: { id: true, firstName: true, lastName: true } },
      },
    })

    for (const task of overdue) {
      if (!task.assignedToId) continue

      const existing = await this.prisma.notification.findFirst({
        where: {
          userId: task.assignedToId,
          type: 'TASK_UPDATED',
          data: { path: ['taskId'], equals: task.id },
          createdAt: { gte: dayjs().subtract(1, 'day').toDate() },
        },
      })

      if (!existing) {
        await this.prisma.notification.create({
          data: {
            userId: task.assignedToId,
            type: 'TASK_UPDATED',
            title: 'Task Overdue',
            message: `Task "${task.title}" is overdue. Please update its status.`,
            data: { taskId: task.id },
          },
        })
        this.gateway.emitNotification(task.assignedToId, {
          type: 'TASK_UPDATED',
          title: 'Task Overdue',
          message: `Task "${task.title}" is overdue`,
        })
      }
    }

    if (overdue.length > 0) {
      this.logger.log(`Notified ${overdue.length} overdue tasks`)
    }
  }

  // Every Sunday midnight — generate weekly attendance summary for admins
  @Cron('0 0 * * 0', { timeZone: 'Asia/Dhaka' })
  async weeklyAttendanceSummary() {
    const tz = this.config.get('office.timezone')
    const weekStart = dayjs().tz(tz).subtract(7, 'day').startOf('day').toDate()
    const weekEnd = dayjs().tz(tz).startOf('day').toDate()

    const [present, absent, late, totalEmployees] = await Promise.all([
      this.prisma.attendance.count({ where: { date: { gte: weekStart, lte: weekEnd }, status: 'PRESENT' } }),
      this.prisma.attendance.count({ where: { date: { gte: weekStart, lte: weekEnd }, status: 'ABSENT' } }),
      this.prisma.attendance.count({ where: { date: { gte: weekStart, lte: weekEnd }, isLate: true } }),
      this.prisma.user.count({ where: { status: 'ACTIVE', role: 'EMPLOYEE' } }),
    ])

    const admins = await this.prisma.user.findMany({
      where: { role: { in: ['SUPER_ADMIN', 'HR_MANAGER'] }, status: 'ACTIVE' },
      select: { id: true },
    })

    for (const admin of admins) {
      await this.prisma.notification.create({
        data: {
          userId: admin.id,
          type: 'SYSTEM',
          title: 'Weekly Attendance Summary',
          message: `Last 7 days: ${present} Present, ${absent} Absent, ${late} Late arrivals. Total employees: ${totalEmployees}`,
          data: { weekStart, weekEnd, present, absent, late },
        },
      })
      this.gateway.emitNotification(admin.id, {
        type: 'SYSTEM',
        title: 'Weekly Attendance Summary',
        message: `Last 7 days: Present ${present}, Absent ${absent}, Late ${late}`,
      })
    }

    this.logger.log('Weekly attendance summary sent to admins')
  }
}
