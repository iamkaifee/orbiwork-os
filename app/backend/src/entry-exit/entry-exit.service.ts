import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common'
import { totp } from 'otplib'
import { PrismaService } from '../prisma/prisma.service'
import { MailService } from '../mail/mail.service'
import { AttendanceService } from '../attendance/attendance.service'

const CODE_EXPIRY_MINUTES = 10

@Injectable()
export class EntryExitService {
  constructor(
    private prisma: PrismaService,
    private mail: MailService,
    private attendance: AttendanceService,
  ) {
    totp.options = { step: CODE_EXPIRY_MINUTES * 60, digits: 6 }
  }

  // ─── ENTRY ───────────────────────────────────────────────

  async requestEntry(userId: string, note?: string, ipAddress?: string) {
    const existing = await this.prisma.entryRequest.findFirst({
      where: { userId, status: 'PENDING' },
    })
    if (existing) throw new BadRequestException('You already have a pending entry request')

    const request = await this.prisma.entryRequest.create({
      data: { userId, note, ipAddress, status: 'PENDING' },
    })

    await this.prisma.notification.create({
      data: {
        userId: await this.getBossId(),
        type: 'ENTRY_REQUEST',
        title: 'New Entry Request',
        message: `An employee has requested office entry`,
        data: { requestId: request.id, userId },
      },
    })

    await this.prisma.auditLog.create({
      data: { userId, action: 'ENTRY_REQUEST', entity: 'EntryRequest', entityId: request.id, ipAddress },
    })

    return { message: 'Entry request submitted. Waiting for approval.', data: request }
  }

  async approveEntry(requestId: string, approvedById: string) {
    const request = await this.prisma.entryRequest.findUnique({
      where: { id: requestId },
      include: { user: true },
    })
    if (!request) throw new NotFoundException('Entry request not found')
    if (request.status !== 'PENDING') throw new BadRequestException('Request is no longer pending')

    const secret = `${request.userId}-${request.id}-${Date.now()}`
    const code = String(Math.floor(100000 + Math.random() * 900000))
    const codeExpiresAt = new Date(Date.now() + CODE_EXPIRY_MINUTES * 60 * 1000)

    const updated = await this.prisma.entryRequest.update({
      where: { id: requestId },
      data: {
        status: 'APPROVED',
        accessCode: code,
        codeExpiresAt,
        approvedById,
        approvedAt: new Date(),
      },
    })

    await this.prisma.notification.create({
      data: {
        userId: request.userId,
        type: 'ENTRY_APPROVED',
        title: 'Entry Request Approved',
        message: `Your entry request has been approved. Use code: ${code}`,
        data: { code, expiresAt: codeExpiresAt, requestId },
      },
    })

    await this.mail.sendAccessCode(
      request.user.email,
      `${request.user.firstName} ${request.user.lastName}`,
      code,
      CODE_EXPIRY_MINUTES,
    )

    await this.prisma.auditLog.create({
      data: {
        userId: approvedById,
        action: 'ENTRY_APPROVED',
        entity: 'EntryRequest',
        entityId: requestId,
        metadata: { code: '[REDACTED]', expiresAt: codeExpiresAt },
      },
    })

    return { message: 'Entry request approved. Access code sent to employee.', data: updated }
  }

  async rejectEntry(requestId: string, rejectedById: string, reason: string) {
    const request = await this.prisma.entryRequest.findUnique({
      where: { id: requestId },
      include: { user: true },
    })
    if (!request) throw new NotFoundException('Entry request not found')
    if (request.status !== 'PENDING') throw new BadRequestException('Request is no longer pending')

    const updated = await this.prisma.entryRequest.update({
      where: { id: requestId },
      data: { status: 'REJECTED', rejectedReason: reason, approvedById: rejectedById, approvedAt: new Date() },
    })

    await this.prisma.notification.create({
      data: {
        userId: request.userId,
        type: 'ENTRY_REJECTED',
        title: 'Entry Request Rejected',
        message: `Your entry request was rejected. Reason: ${reason}`,
        data: { requestId, reason },
      },
    })

    await this.mail.sendNotification(
      request.user.email,
      `${request.user.firstName} ${request.user.lastName}`,
      'Entry Request Rejected',
      `Your entry request has been rejected. Reason: ${reason}`,
    )

    await this.prisma.auditLog.create({
      data: { userId: rejectedById, action: 'ENTRY_REJECTED', entity: 'EntryRequest', entityId: requestId },
    })

    return { message: 'Entry request rejected', data: updated }
  }

  async verifyEntryCode(userId: string, code: string, ipAddress?: string) {
    const request = await this.prisma.entryRequest.findFirst({
      where: {
        userId,
        status: 'APPROVED',
        accessCode: code,
        codeExpiresAt: { gt: new Date() },
      },
    })

    if (!request) {
      await this.prisma.auditLog.create({
        data: {
          userId,
          action: 'ACCESS_CODE_USED',
          ipAddress,
          metadata: { success: false, reason: 'Invalid or expired code' },
        },
      })
      throw new BadRequestException('Invalid or expired access code')
    }

    await this.prisma.entryRequest.update({
      where: { id: request.id },
      data: { status: 'USED', usedAt: new Date() },
    })

    await this.prisma.auditLog.create({
      data: {
        userId,
        action: 'ACCESS_CODE_USED',
        entity: 'EntryRequest',
        entityId: request.id,
        ipAddress,
        metadata: { success: true },
      },
    })

    await this.attendance.checkIn(userId, 'Entry via access code', ipAddress)

    return { message: 'Access code verified. Entry granted. Checked in.', data: { success: true } }
  }

  // ─── EXIT ────────────────────────────────────────────────

  async requestExit(userId: string, reason?: string, ipAddress?: string) {
    const existing = await this.prisma.exitRequest.findFirst({
      where: { userId, status: 'PENDING' },
    })
    if (existing) throw new BadRequestException('You already have a pending exit request')

    const request = await this.prisma.exitRequest.create({
      data: { userId, reason, ipAddress, status: 'PENDING' },
    })

    await this.prisma.notification.create({
      data: {
        userId: await this.getBossId(),
        type: 'EXIT_REQUEST',
        title: 'New Exit Request',
        message: `An employee has requested to leave the office`,
        data: { requestId: request.id, userId },
      },
    })

    await this.prisma.auditLog.create({
      data: { userId, action: 'EXIT_REQUEST', entity: 'ExitRequest', entityId: request.id, ipAddress },
    })

    return { message: 'Exit request submitted. Waiting for approval.', data: request }
  }

  async approveExit(requestId: string, approvedById: string, ipAddress?: string) {
    const request = await this.prisma.exitRequest.findUnique({
      where: { id: requestId },
      include: { user: true },
    })
    if (!request) throw new NotFoundException('Exit request not found')
    if (request.status !== 'PENDING') throw new BadRequestException('Request is no longer pending')

    const updated = await this.prisma.exitRequest.update({
      where: { id: requestId },
      data: { status: 'APPROVED', approvedById, approvedAt: new Date() },
    })

    await this.prisma.notification.create({
      data: {
        userId: request.userId,
        type: 'EXIT_APPROVED',
        title: 'Exit Request Approved',
        message: 'Your exit request has been approved. You may leave.',
        data: { requestId },
      },
    })

    await this.mail.sendNotification(
      request.user.email,
      `${request.user.firstName} ${request.user.lastName}`,
      'Exit Request Approved',
      'Your exit request has been approved. Please proceed to check out.',
    )

    await this.attendance.checkOut(request.userId, 'Exit via approved request', ipAddress)

    await this.prisma.auditLog.create({
      data: { userId: approvedById, action: 'EXIT_APPROVED', entity: 'ExitRequest', entityId: requestId },
    })

    return { message: 'Exit approved. Employee checked out.', data: updated }
  }

  async rejectExit(requestId: string, rejectedById: string, reason: string) {
    const request = await this.prisma.exitRequest.findUnique({
      where: { id: requestId },
      include: { user: true },
    })
    if (!request) throw new NotFoundException('Exit request not found')
    if (request.status !== 'PENDING') throw new BadRequestException('Request is no longer pending')

    const updated = await this.prisma.exitRequest.update({
      where: { id: requestId },
      data: { status: 'REJECTED', rejectedReason: reason, approvedById: rejectedById, approvedAt: new Date() },
    })

    await this.prisma.notification.create({
      data: {
        userId: request.userId,
        type: 'EXIT_REJECTED',
        title: 'Exit Request Rejected',
        message: `Your exit request was rejected. Reason: ${reason}`,
        data: { requestId, reason },
      },
    })

    return { message: 'Exit request rejected', data: updated }
  }

  // ─── QUERIES ─────────────────────────────────────────────

  async getEntryRequests(query: { status?: string; page?: number; limit?: number }) {
    const page = Number(query.page) || 1
    const limit = Number(query.limit) || 20
    const skip = (page - 1) * limit
    const where: any = {}
    if (query.status) where.status = query.status

    const [records, total] = await Promise.all([
      this.prisma.entryRequest.findMany({
        where,
        include: {
          user: { select: { id: true, firstName: true, lastName: true, employeeId: true, department: { select: { name: true } } } },
          approvedBy: { select: { id: true, firstName: true, lastName: true } },
        },
        orderBy: { requestedAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.entryRequest.count({ where }),
    ])

    return { message: 'Entry requests fetched', data: { records, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } } }
  }

  async getExitRequests(query: { status?: string; page?: number; limit?: number }) {
    const page = Number(query.page) || 1
    const limit = Number(query.limit) || 20
    const skip = (page - 1) * limit
    const where: any = {}
    if (query.status) where.status = query.status

    const [records, total] = await Promise.all([
      this.prisma.exitRequest.findMany({
        where,
        include: {
          user: { select: { id: true, firstName: true, lastName: true, employeeId: true, department: { select: { name: true } } } },
          approvedBy: { select: { id: true, firstName: true, lastName: true } },
        },
        orderBy: { requestedAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.exitRequest.count({ where }),
    ])

    return { message: 'Exit requests fetched', data: { records, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } } }
  }

  async getMyRequests(userId: string) {
    const [entryRequests, exitRequests] = await Promise.all([
      this.prisma.entryRequest.findMany({
        where: { userId },
        orderBy: { requestedAt: 'desc' },
        take: 10,
      }),
      this.prisma.exitRequest.findMany({
        where: { userId },
        orderBy: { requestedAt: 'desc' },
        take: 10,
      }),
    ])

    return { message: 'My requests fetched', data: { entryRequests, exitRequests } }
  }

  private async getBossId(): Promise<string> {
    const boss = await this.prisma.user.findFirst({
      where: { role: 'SUPER_ADMIN', status: 'ACTIVE' },
      select: { id: true },
    })
    return boss?.id || ''
  }
}
