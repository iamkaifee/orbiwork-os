import { Injectable, BadRequestException, NotFoundException, Optional } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import * as dayjs from 'dayjs'
import * as timezone from 'dayjs/plugin/timezone'
import * as utc from 'dayjs/plugin/utc'
import { PrismaService } from '../prisma/prisma.service'
import { AttendanceQueryDto } from './dto/attendance.dto'
import { EventsGateway } from '../gateway/events.gateway'

dayjs.extend(utc)
dayjs.extend(timezone)

@Injectable()
export class AttendanceService {
  private readonly tz: string
  private readonly startTime: string
  private readonly lateAfter: string
  private readonly endTime: string

  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
    @Optional() private gateway?: EventsGateway,
  ) {
    this.tz = config.get('office.timezone')
    this.startTime = config.get('office.startTime')
    this.lateAfter = config.get('office.lateAfter')
    this.endTime = config.get('office.endTime')
  }

  async checkIn(userId: string, note?: string, ipAddress?: string) {
    const now = dayjs().tz(this.tz)
    const today = now.format('YYYY-MM-DD')
    const todayDate = new Date(today)

    const existing = await this.prisma.attendance.findUnique({
      where: { userId_date: { userId, date: todayDate } },
    })

    if (existing?.checkIn) {
      throw new BadRequestException('Already checked in today')
    }

    const [officeHour, officeMin] = this.startTime.split(':').map(Number)
    const [lateHour, lateMin] = this.lateAfter.split(':').map(Number)
    const officeStart = now.clone().hour(officeHour).minute(officeMin).second(0)
    const lateThreshold = now.clone().hour(lateHour).minute(lateMin).second(0)

    const isLate = now.isAfter(lateThreshold)
    const lateMinutes = isLate ? now.diff(officeStart, 'minute') : 0

    const attendance = await this.prisma.attendance.upsert({
      where: { userId_date: { userId, date: todayDate } },
      create: {
        userId,
        date: todayDate,
        checkIn: now.toDate(),
        status: isLate ? 'LATE' : 'PRESENT',
        isLate,
        lateMinutes: lateMinutes > 0 ? lateMinutes : undefined,
        note,
      },
      update: {
        checkIn: now.toDate(),
        status: isLate ? 'LATE' : 'PRESENT',
        isLate,
        lateMinutes: lateMinutes > 0 ? lateMinutes : undefined,
        note,
      },
    })

    await this.prisma.auditLog.create({
      data: {
        userId,
        action: 'ATTENDANCE_CHECKIN',
        entity: 'Attendance',
        entityId: attendance.id,
        ipAddress,
        metadata: { isLate, lateMinutes },
      },
    })

    this.gateway?.emitDashboardUpdate({ type: 'attendance:checkin', userId, isLate })

    return {
      message: isLate ? `Checked in (Late by ${lateMinutes} minutes)` : 'Checked in successfully',
      data: attendance,
    }
  }

  async checkOut(userId: string, note?: string, ipAddress?: string) {
    const now = dayjs().tz(this.tz)
    const today = now.format('YYYY-MM-DD')
    const todayDate = new Date(today)

    const attendance = await this.prisma.attendance.findUnique({
      where: { userId_date: { userId, date: todayDate } },
    })

    if (!attendance?.checkIn) {
      throw new BadRequestException('You have not checked in today')
    }

    if (attendance.checkOut) {
      throw new BadRequestException('Already checked out today')
    }

    const checkInTime = dayjs(attendance.checkIn).tz(this.tz)
    const workingHours = now.diff(checkInTime, 'minute') / 60

    const [endHour, endMin] = this.endTime.split(':').map(Number)
    const officeEnd = now.clone().hour(endHour).minute(endMin).second(0)
    const overtime = now.isAfter(officeEnd) ? now.diff(officeEnd, 'minute') / 60 : 0

    const updated = await this.prisma.attendance.update({
      where: { id: attendance.id },
      data: {
        checkOut: now.toDate(),
        workingHours: Math.round(workingHours * 100) / 100,
        overtime: overtime > 0 ? Math.round(overtime * 100) / 100 : undefined,
        note: note || attendance.note,
      },
    })

    await this.prisma.auditLog.create({
      data: {
        userId,
        action: 'ATTENDANCE_CHECKOUT',
        entity: 'Attendance',
        entityId: updated.id,
        ipAddress,
        metadata: { workingHours: updated.workingHours, overtime: updated.overtime },
      },
    })

    return {
      message: 'Checked out successfully',
      data: updated,
    }
  }

  async getTodayStatus(userId: string) {
    const today = dayjs().tz(this.tz).format('YYYY-MM-DD')
    const attendance = await this.prisma.attendance.findUnique({
      where: { userId_date: { userId, date: new Date(today) } },
    })

    return {
      message: 'Today status fetched',
      data: {
        attendance,
        hasCheckedIn: !!attendance?.checkIn,
        hasCheckedOut: !!attendance?.checkOut,
        isLate: attendance?.isLate || false,
      },
    }
  }

  async getAttendanceList(query: AttendanceQueryDto) {
    const page = Number(query.page) || 1
    const limit = Number(query.limit) || 20
    const skip = (page - 1) * limit

    const where: any = {}
    if (query.userId) where.userId = query.userId
    if (query.status) where.status = query.status
    if (query.date) where.date = new Date(query.date)
    if (query.startDate || query.endDate) {
      where.date = {}
      if (query.startDate) where.date.gte = new Date(query.startDate)
      if (query.endDate) where.date.lte = new Date(query.endDate)
    }

    const [records, total] = await Promise.all([
      this.prisma.attendance.findMany({
        where,
        include: {
          user: { select: { id: true, firstName: true, lastName: true, employeeId: true, department: { select: { name: true } } } },
        },
        orderBy: [{ date: 'desc' }, { checkIn: 'desc' }],
        skip,
        take: limit,
      }),
      this.prisma.attendance.count({ where }),
    ])

    return {
      message: 'Attendance list fetched',
      data: { records, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } },
    }
  }

  async getMyAttendance(userId: string, query: AttendanceQueryDto) {
    return this.getAttendanceList({ ...query, userId })
  }

  async getDailySummary(date?: string) {
    const targetDate = date
      ? new Date(date)
      : new Date(dayjs().tz(this.tz).format('YYYY-MM-DD'))

    const [present, absent, late, total] = await Promise.all([
      this.prisma.attendance.count({ where: { date: targetDate, status: 'PRESENT' } }),
      this.prisma.attendance.count({ where: { date: targetDate, status: 'ABSENT' } }),
      this.prisma.attendance.count({ where: { date: targetDate, status: 'LATE' } }),
      this.prisma.user.count({ where: { status: 'ACTIVE' } }),
    ])

    return {
      message: 'Daily summary fetched',
      data: {
        date: targetDate,
        total,
        present,
        absent: total - present - late,
        late,
        notMarked: total - present - absent - late,
      },
    }
  }

  async getWeeklyChart() {
    const tz = this.tz
    const today = dayjs().tz(tz)
    const days = []

    for (let i = 6; i >= 0; i--) {
      const day = today.subtract(i, 'day')
      const date = new Date(day.format('YYYY-MM-DD'))
      const label = day.format('ddd')

      const [present, late, absent] = await Promise.all([
        this.prisma.attendance.count({ where: { date, status: 'PRESENT' } }),
        this.prisma.attendance.count({ where: { date, status: 'LATE' } }),
        this.prisma.attendance.count({ where: { date, status: 'ABSENT' } }),
      ])

      days.push({ day: label, date: day.format('YYYY-MM-DD'), present, late, absent })
    }

    return { message: 'Weekly chart data fetched', data: days }
  }
}
