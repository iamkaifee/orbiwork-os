import { Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'

@Injectable()
export class NoticesService {
  constructor(private prisma: PrismaService) {}

  async create(dto: any, createdById: string) {
    const notice = await this.prisma.notice.create({
      data: {
        title: dto.title,
        content: dto.content,
        createdById,
        publishedAt: dto.publishedAt ? new Date(dto.publishedAt) : undefined,
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : undefined,
      },
      include: { createdBy: { select: { id: true, firstName: true, lastName: true } } },
    })

    const users = await this.prisma.user.findMany({
      where: { status: 'ACTIVE', id: { not: createdById } },
      select: { id: true },
    })

    await this.prisma.notification.createMany({
      data: users.map((u) => ({
        userId: u.id,
        type: 'NOTICE' as any,
        title: notice.title,
        message: notice.content.substring(0, 100) + (notice.content.length > 100 ? '...' : ''),
        data: { noticeId: notice.id },
      })),
    })

    return { message: 'Notice published', data: notice }
  }

  async findAll(query: any) {
    const page = Number(query.page) || 1
    const limit = Number(query.limit) || 20
    const skip = (page - 1) * limit

    const where: any = {}
    if (query.activeOnly === 'true') {
      where.isActive = true
      where.OR = [{ expiresAt: null }, { expiresAt: { gt: new Date() } }]
    }

    const [notices, total] = await Promise.all([
      this.prisma.notice.findMany({
        where,
        include: { createdBy: { select: { id: true, firstName: true, lastName: true } } },
        orderBy: { publishedAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.notice.count({ where }),
    ])

    return { message: 'Notices fetched', data: { notices, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } } }
  }

  async update(id: string, dto: any) {
    const notice = await this.prisma.notice.findUnique({ where: { id } })
    if (!notice) throw new NotFoundException('Notice not found')
    const updated = await this.prisma.notice.update({ where: { id }, data: dto })
    return { message: 'Notice updated', data: updated }
  }

  async remove(id: string) {
    const notice = await this.prisma.notice.findUnique({ where: { id } })
    if (!notice) throw new NotFoundException('Notice not found')
    await this.prisma.notice.delete({ where: { id } })
    return { message: 'Notice deleted' }
  }
}
