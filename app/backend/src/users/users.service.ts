import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

const userSelect = {
  id: true,
  email: true,
  phone: true,
  firstName: true,
  lastName: true,
  avatar: true,
  role: true,
  status: true,
  employeeId: true,
  joinedAt: true,
  createdAt: true,
  updatedAt: true,
  department: { select: { id: true, name: true } },
  designation: { select: { id: true, name: true } },
};

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async findAll(query: { page?: number; limit?: number; search?: string; role?: string; status?: string; departmentId?: string }) {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (query.search) {
      where.OR = [
        { firstName: { contains: query.search, mode: 'insensitive' } },
        { lastName: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
        { employeeId: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    if (query.role) where.role = query.role;
    if (query.status) where.status = query.status;
    if (query.departmentId) where.departmentId = query.departmentId;

    const [users, total] = await Promise.all([
      this.prisma.user.findMany({ where, select: userSelect, skip, take: limit, orderBy: { createdAt: 'desc' } }),
      this.prisma.user.count({ where }),
    ]);

    return {
      message: 'Users fetched',
      data: { users, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } },
    };
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id }, select: userSelect });
    if (!user) throw new NotFoundException('User not found');
    return { message: 'User fetched', data: user };
  }

  async create(dto: CreateUserDto, createdById: string) {
    const existing = await this.prisma.user.findFirst({
      where: { OR: [{ email: dto.email }, ...(dto.phone ? [{ phone: dto.phone }] : [])] },
    });
    if (existing) throw new ConflictException('User with this email or phone already exists');

    const hashedPassword = await argon2.hash(dto.password);
    const employeeId = `EMP-${Date.now().toString().slice(-6)}`;

    const user = await this.prisma.user.create({
      data: {
        ...dto,
        password: hashedPassword,
        employeeId,
        joinedAt: dto.joinedAt ? new Date(dto.joinedAt) : undefined,
      },
      select: userSelect,
    });

    await this.prisma.auditLog.create({
      data: {
        userId: createdById,
        action: 'CREATE',
        entity: 'User',
        entityId: user.id,
        newValue: { email: user.email, role: user.role },
      },
    });

    return { message: 'User created successfully', data: user };
  }

  async update(id: string, dto: UpdateUserDto, updatedById: string) {
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('User not found');

    const user = await this.prisma.user.update({
      where: { id },
      data: { ...dto, joinedAt: (dto as any).joinedAt ? new Date((dto as any).joinedAt) : undefined },
      select: userSelect,
    });

    await this.prisma.auditLog.create({
      data: {
        userId: updatedById,
        action: 'UPDATE',
        entity: 'User',
        entityId: id,
        newValue: dto as any,
      },
    });

    return { message: 'User updated successfully', data: user };
  }

  async remove(id: string, deletedById: string) {
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('User not found');

    await this.prisma.user.update({
      where: { id },
      data: { status: 'INACTIVE' },
    });

    await this.prisma.auditLog.create({
      data: {
        userId: deletedById,
        action: 'DELETE',
        entity: 'User',
        entityId: id,
      },
    });

    return { message: 'User deactivated successfully' };
  }

  async getDepartments() {
    const departments = await this.prisma.department.findMany({
      include: { designations: true, _count: { select: { users: true } } },
      orderBy: { name: 'asc' },
    });
    return { message: 'Departments fetched', data: departments };
  }

  async createDepartment(name: string, description?: string) {
    const dept = await this.prisma.department.create({ data: { name, description } });
    return { message: 'Department created', data: dept };
  }

  async createDesignation(name: string, departmentId: string) {
    const designation = await this.prisma.designation.create({
      data: { name, departmentId },
    });
    return { message: 'Designation created', data: designation };
  }

  async updateDepartment(id: string, name: string) {
    const dept = await this.prisma.department.update({ where: { id }, data: { name } });
    return { message: 'Department updated', data: dept };
  }

  async deleteDepartment(id: string) {
    const count = await this.prisma.user.count({ where: { departmentId: id } });
    if (count > 0) throw new Error('Cannot delete department with active employees');
    await this.prisma.department.delete({ where: { id } });
    return { message: 'Department deleted' };
  }

  async updateDesignation(id: string, name: string) {
    const desig = await this.prisma.designation.update({ where: { id }, data: { name } });
    return { message: 'Designation updated', data: desig };
  }

  async deleteDesignation(id: string) {
    await this.prisma.designation.delete({ where: { id } });
    return { message: 'Designation deleted' };
  }
}
