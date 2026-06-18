import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { Role } from '@prisma/client'

@Injectable()
export class TasksService {
  constructor(private prisma: PrismaService) {}

  async create(dto: any, createdById: string) {
    const task = await this.prisma.task.create({
      data: {
        title: dto.title,
        description: dto.description,
        priority: dto.priority || 'MEDIUM',
        status: 'TODO',
        assignedToId: dto.assignedToId,
        createdById,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined,
      },
      include: {
        assignedTo: { select: { id: true, firstName: true, lastName: true, email: true } },
        createdBy: { select: { id: true, firstName: true, lastName: true } },
      },
    })

    if (dto.assignedToId) {
      await this.prisma.notification.create({
        data: {
          userId: dto.assignedToId,
          type: 'TASK_ASSIGNED',
          title: 'New Task Assigned',
          message: `You have been assigned a new task: "${task.title}"`,
          data: { taskId: task.id },
        },
      })
    }

    await this.prisma.auditLog.create({
      data: { userId: createdById, action: 'CREATE', entity: 'Task', entityId: task.id, newValue: dto },
    })

    return { message: 'Task created', data: task }
  }

  async findAll(query: any, userId: string, userRole: Role) {
    const page = Number(query.page) || 1
    const limit = Number(query.limit) || 20
    const skip = (page - 1) * limit
    const where: any = {}

    if (userRole === 'EMPLOYEE') {
      where.OR = [{ assignedToId: userId }, { createdById: userId }]
    }
    if (query.status) where.status = query.status
    if (query.priority) where.priority = query.priority
    if (query.assignedToId) where.assignedToId = query.assignedToId

    const [tasks, total] = await Promise.all([
      this.prisma.task.findMany({
        where,
        include: {
          assignedTo: { select: { id: true, firstName: true, lastName: true } },
          createdBy: { select: { id: true, firstName: true, lastName: true } },
          _count: { select: { comments: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.task.count({ where }),
    ])

    return { message: 'Tasks fetched', data: { tasks, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } } }
  }

  async findOne(id: string, userId: string, userRole: Role) {
    const task = await this.prisma.task.findUnique({
      where: { id },
      include: {
        assignedTo: { select: { id: true, firstName: true, lastName: true, email: true } },
        createdBy: { select: { id: true, firstName: true, lastName: true } },
        comments: {
          include: { user: { select: { id: true, firstName: true, lastName: true, avatar: true } } },
          orderBy: { createdAt: 'asc' },
        },
      },
    })

    if (!task) throw new NotFoundException('Task not found')

    if (userRole === 'EMPLOYEE' && task.assignedToId !== userId && task.createdById !== userId) {
      throw new ForbiddenException('You do not have access to this task')
    }

    return { message: 'Task fetched', data: task }
  }

  async update(id: string, dto: any, userId: string, userRole: Role) {
    const task = await this.prisma.task.findUnique({ where: { id } })
    if (!task) throw new NotFoundException('Task not found')

    if (userRole === 'EMPLOYEE' && task.assignedToId !== userId) {
      const allowedFields = ['status']
      const keys = Object.keys(dto)
      if (!keys.every((k) => allowedFields.includes(k))) {
        throw new ForbiddenException('Employees can only update task status')
      }
    }

    const data: any = { ...dto }
    if (dto.dueDate) data.dueDate = new Date(dto.dueDate)
    if (dto.status === 'DONE') data.completedAt = new Date()

    const updated = await this.prisma.task.update({
      where: { id },
      data,
      include: {
        assignedTo: { select: { id: true, firstName: true, lastName: true } },
        createdBy: { select: { id: true, firstName: true, lastName: true } },
      },
    })

    if (task.assignedToId && task.assignedToId !== userId) {
      await this.prisma.notification.create({
        data: {
          userId: task.assignedToId,
          type: 'TASK_UPDATED',
          title: 'Task Updated',
          message: `Task "${task.title}" has been updated`,
          data: { taskId: id },
        },
      })
    }

    await this.prisma.auditLog.create({
      data: { userId, action: 'UPDATE', entity: 'Task', entityId: id, newValue: dto },
    })

    return { message: 'Task updated', data: updated }
  }

  async addComment(taskId: string, userId: string, content: string) {
    const task = await this.prisma.task.findUnique({ where: { id: taskId } })
    if (!task) throw new NotFoundException('Task not found')

    const comment = await this.prisma.taskComment.create({
      data: { taskId, userId, content },
      include: { user: { select: { id: true, firstName: true, lastName: true, avatar: true } } },
    })

    return { message: 'Comment added', data: comment }
  }

  async delete(id: string, userId: string) {
    const task = await this.prisma.task.findUnique({ where: { id } })
    if (!task) throw new NotFoundException('Task not found')
    if (task.createdById !== userId) throw new ForbiddenException('Only task creator can delete it')

    await this.prisma.task.delete({ where: { id } })
    await this.prisma.auditLog.create({
      data: { userId, action: 'DELETE', entity: 'Task', entityId: id },
    })

    return { message: 'Task deleted' }
  }
}
