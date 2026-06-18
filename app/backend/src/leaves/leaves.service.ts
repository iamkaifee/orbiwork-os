import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common'
import * as dayjs from 'dayjs'
import { PrismaService } from '../prisma/prisma.service'
import { MailService } from '../mail/mail.service'

@Injectable()
export class LeavesService {
  constructor(
    private prisma: PrismaService,
    private mail: MailService,
  ) {}

  async request(userId: string, dto: { type: string; startDate: string; endDate: string; reason: string }) {
    const start = dayjs(dto.startDate)
    const end = dayjs(dto.endDate)
    if (end.isBefore(start)) throw new BadRequestException('End date must be after start date')

    const totalDays = end.diff(start, 'day') + 1

    const leave = await this.prisma.leave.create({
      data: {
        userId,
        type: dto.type as any,
        startDate: start.toDate(),
        endDate: end.toDate(),
        totalDays,
        reason: dto.reason,
        status: 'PENDING',
      },
    })

    const boss = await this.prisma.user.findFirst({ where: { role: 'SUPER_ADMIN', status: 'ACTIVE' } })
    if (boss) {
      await this.prisma.notification.create({
        data: {
          userId: boss.id,
          type: 'LEAVE_REQUEST',
          title: 'New Leave Request',
          message: `An employee has requested ${totalDays} day(s) leave`,
          data: { leaveId: leave.id, userId, type: dto.type },
        },
      })
    }

    return { message: 'Leave request submitted', data: leave }
  }

  async approve(leaveId: string, approvedById: string) {
    const leave = await this.prisma.leave.findUnique({
      where: { id: leaveId },
      include: { user: true },
    })
    if (!leave) throw new NotFoundException('Leave not found')
    if (leave.status !== 'PENDING') throw new BadRequestException('Leave is not pending')

    const updated = await this.prisma.leave.update({
      where: { id: leaveId },
      data: { status: 'APPROVED', approvedById, approvedAt: new Date() },
    })

    const start = dayjs(leave.startDate)
    const end = dayjs(leave.endDate)
    for (let d = start; !d.isAfter(end); d = d.add(1, 'day')) {
      await this.prisma.attendance.upsert({
        where: { userId_date: { userId: leave.userId, date: d.toDate() } },
        create: { userId: leave.userId, date: d.toDate(), status: 'ON_LEAVE' },
        update: { status: 'ON_LEAVE' },
      })
    }

    await this.prisma.notification.create({
      data: {
        userId: leave.userId,
        type: 'LEAVE_APPROVED',
        title: 'Leave Approved',
        message: `Your ${leave.type.toLowerCase()} leave has been approved`,
        data: { leaveId },
      },
    })

    await this.mail.sendNotification(
      leave.user.email,
      `${leave.user.firstName} ${leave.user.lastName}`,
      'Leave Request Approved',
      `Your ${leave.type.toLowerCase()} leave from ${dayjs(leave.startDate).format('DD MMM YYYY')} to ${dayjs(leave.endDate).format('DD MMM YYYY')} has been approved.`,
    )

    return { message: 'Leave approved', data: updated }
  }

  async reject(leaveId: string, rejectedById: string, reason: string) {
    const leave = await this.prisma.leave.findUnique({
      where: { id: leaveId },
      include: { user: true },
    })
    if (!leave) throw new NotFoundException('Leave not found')
    if (leave.status !== 'PENDING') throw new BadRequestException('Leave is not pending')

    const updated = await this.prisma.leave.update({
      where: { id: leaveId },
      data: { status: 'REJECTED', approvedById: rejectedById, approvedAt: new Date(), rejectedReason: reason },
    })

    await this.prisma.notification.create({
      data: {
        userId: leave.userId,
        type: 'LEAVE_REJECTED',
        title: 'Leave Rejected',
        message: `Your leave request was rejected. Reason: ${reason}`,
        data: { leaveId, reason },
      },
    })

    return { message: 'Leave rejected', data: updated }
  }

  async findAll(query: any) {
    const page = Number(query.page) || 1
    const limit = Number(query.limit) || 20
    const skip = (page - 1) * limit
    const where: any = {}
    if (query.userId) where.userId = query.userId
    if (query.status) where.status = query.status
    if (query.type) where.type = query.type

    const [leaves, total] = await Promise.all([
      this.prisma.leave.findMany({
        where,
        include: {
          user: { select: { id: true, firstName: true, lastName: true, employeeId: true, department: { select: { name: true } } } },
          approvedBy: { select: { id: true, firstName: true, lastName: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.leave.count({ where }),
    ])

    return { message: 'Leaves fetched', data: { leaves, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } } }
  }

  async getMyLeaves(userId: string, query: any) {
    return this.findAll({ ...query, userId })
  }
}
