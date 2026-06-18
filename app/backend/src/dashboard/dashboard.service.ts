import { Injectable } from '@nestjs/common'
import * as dayjs from 'dayjs'
import * as timezone from 'dayjs/plugin/timezone'
import * as utc from 'dayjs/plugin/utc'
import { ConfigService } from '@nestjs/config'
import { PrismaService } from '../prisma/prisma.service'

dayjs.extend(utc)
dayjs.extend(timezone)

@Injectable()
export class DashboardService {
  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
  ) {}

  async getStats() {
    const tz = this.config.get('office.timezone')
    const today = new Date(dayjs().tz(tz).format('YYYY-MM-DD'))

    const [
      totalEmployees,
      presentToday,
      lateToday,
      pendingEntryRequests,
      pendingExitRequests,
      activeTasks,
      pendingLeaves,
    ] = await Promise.all([
      this.prisma.user.count({ where: { status: 'ACTIVE', role: 'EMPLOYEE' } }),
      this.prisma.attendance.count({ where: { date: today, status: { in: ['PRESENT', 'LATE'] } } }),
      this.prisma.attendance.count({ where: { date: today, isLate: true } }),
      this.prisma.entryRequest.count({ where: { status: 'PENDING' } }),
      this.prisma.exitRequest.count({ where: { status: 'PENDING' } }),
      this.prisma.task.count({ where: { status: { in: ['TODO', 'IN_PROGRESS', 'IN_REVIEW'] } } }),
      this.prisma.leave.count({ where: { status: 'PENDING' } }),
    ])

    const absentToday = totalEmployees - presentToday

    return {
      message: 'Dashboard stats fetched',
      data: {
        totalEmployees,
        presentToday,
        absentToday,
        lateToday,
        pendingEntryRequests,
        pendingExitRequests,
        activeTasks,
        pendingLeaves,
      },
    }
  }

  async getAttendanceChart() {
    const tz = this.config.get('office.timezone')
    const today = dayjs().tz(tz)
    const days = []

    for (let i = 6; i >= 0; i--) {
      const day = today.subtract(i, 'day')
      const date = new Date(day.format('YYYY-MM-DD'))

      const [present, late, absent] = await Promise.all([
        this.prisma.attendance.count({ where: { date, status: 'PRESENT' } }),
        this.prisma.attendance.count({ where: { date, status: 'LATE' } }),
        this.prisma.attendance.count({ where: { date, status: 'ABSENT' } }),
      ])

      days.push({ day: day.format('ddd'), date: day.format('YYYY-MM-DD'), present, late, absent })
    }

    return { message: 'Attendance chart data fetched', data: days }
  }

  async getPresentEmployees() {
    const tz = this.config.get('office.timezone')
    const today = new Date(dayjs().tz(tz).format('YYYY-MM-DD'))

    const records = await this.prisma.attendance.findMany({
      where: { date: today, status: { in: ['PRESENT', 'LATE'] } },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            employeeId: true,
            avatar: true,
            department: { select: { name: true } },
          },
        },
      },
    })

    return { message: 'Present employees fetched', data: records }
  }

  async getAuditLogs(query: any) {
    const page = Number(query.page) || 1
    const limit = Number(query.limit) || 30
    const skip = (page - 1) * limit

    const [logs, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        include: {
          user: { select: { id: true, firstName: true, lastName: true, employeeId: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.auditLog.count(),
    ])

    return { message: 'Audit logs fetched', data: { logs, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } } }
  }

  async getNotifications(userId: string) {
    const notifications = await this.prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    })
    return { message: 'Notifications fetched', data: notifications }
  }

  async markNotificationRead(notificationId: string, userId: string) {
    await this.prisma.notification.updateMany({
      where: { id: notificationId, userId },
      data: { isRead: true, readAt: new Date() },
    })
    return { message: 'Notification marked as read' }
  }

  async markAllNotificationsRead(userId: string) {
    await this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true, readAt: new Date() },
    })
    return { message: 'All notifications marked as read' }
  }
}
