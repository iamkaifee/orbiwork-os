import { PrismaClient } from '@prisma/client'
import * as argon2 from 'argon2'

const prisma = new PrismaClient()

async function main() {
  console.log('Seeding database...')

  // Departments
  const engineering = await prisma.department.upsert({
    where: { name: 'Engineering' },
    update: {},
    create: { name: 'Engineering', description: 'Software Development Team' },
  })

  const hr = await prisma.department.upsert({
    where: { name: 'Human Resources' },
    update: {},
    create: { name: 'Human Resources', description: 'HR & People Operations' },
  })

  const ops = await prisma.department.upsert({
    where: { name: 'Operations' },
    update: {},
    create: { name: 'Operations', description: 'Office Operations' },
  })

  // Designations
  const sde = await prisma.designation.upsert({
    where: { name_departmentId: { name: 'Software Engineer', departmentId: engineering.id } },
    update: {},
    create: { name: 'Software Engineer', departmentId: engineering.id },
  })

  const hrOfficer = await prisma.designation.upsert({
    where: { name_departmentId: { name: 'HR Officer', departmentId: hr.id } },
    update: {},
    create: { name: 'HR Officer', departmentId: hr.id },
  })

  // Super Admin
  const adminPassword = await argon2.hash('Admin@1234')
  const admin = await prisma.user.upsert({
    where: { email: 'admin@orbiwork.com' },
    update: {},
    create: {
      firstName: 'Super',
      lastName: 'Admin',
      email: 'admin@orbiwork.com',
      password: adminPassword,
      role: 'SUPER_ADMIN',
      employeeId: 'EMP-000001',
      status: 'ACTIVE',
      joinedAt: new Date(),
    },
  })

  // HR Manager
  const hrPassword = await argon2.hash('Hr@1234')
  const hrUser = await prisma.user.upsert({
    where: { email: 'hr@orbiwork.com' },
    update: {},
    create: {
      firstName: 'HR',
      lastName: 'Manager',
      email: 'hr@orbiwork.com',
      password: hrPassword,
      role: 'HR_MANAGER',
      employeeId: 'EMP-000002',
      status: 'ACTIVE',
      departmentId: hr.id,
      designationId: hrOfficer.id,
      joinedAt: new Date(),
    },
  })

  // Sample Employee
  const empPassword = await argon2.hash('Employee@1234')
  await prisma.user.upsert({
    where: { email: 'john@orbiwork.com' },
    update: {},
    create: {
      firstName: 'John',
      lastName: 'Doe',
      email: 'john@orbiwork.com',
      password: empPassword,
      role: 'EMPLOYEE',
      employeeId: 'EMP-000003',
      status: 'ACTIVE',
      departmentId: engineering.id,
      designationId: sde.id,
      joinedAt: new Date(),
    },
  })

  console.log('Seed completed!')
  console.log('Login credentials:')
  console.log('  Super Admin: admin@orbiwork.com / Admin@1234')
  console.log('  HR Manager:  hr@orbiwork.com / Hr@1234')
  console.log('  Employee:    john@orbiwork.com / Employee@1234')
}

main()
  .catch((e) => { console.error(e); process.exit(1) })
  .finally(() => prisma.$disconnect())
