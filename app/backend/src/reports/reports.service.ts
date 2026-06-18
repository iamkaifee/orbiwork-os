import { Injectable } from '@nestjs/common'
import * as dayjs from 'dayjs'
import * as ExcelJS from 'exceljs'
import * as PDFDocument from 'pdfkit'
import { PrismaService } from '../prisma/prisma.service'

@Injectable()
export class ReportsService {
  constructor(private prisma: PrismaService) {}

  async getAttendanceReport(query: { startDate: string; endDate: string; userId?: string; departmentId?: string }) {
    const where: any = {
      date: {
        gte: new Date(query.startDate),
        lte: new Date(query.endDate),
      },
    }
    if (query.userId) where.userId = query.userId
    if (query.departmentId) where.user = { departmentId: query.departmentId }

    const records = await this.prisma.attendance.findMany({
      where,
      include: {
        user: {
          select: {
            id: true, firstName: true, lastName: true, employeeId: true,
            department: { select: { name: true } },
            designation: { select: { name: true } },
          },
        },
      },
      orderBy: [{ date: 'asc' }, { userId: 'asc' }],
    })

    const summary = { totalDays: 0, totalPresent: 0, totalAbsent: 0, totalLate: 0, totalOnLeave: 0, totalWorkingHours: 0, totalOvertime: 0 }
    records.forEach((r) => {
      summary.totalDays++
      if (r.status === 'PRESENT') summary.totalPresent++
      else if (r.status === 'ABSENT') summary.totalAbsent++
      else if (r.status === 'LATE') summary.totalLate++
      else if (r.status === 'ON_LEAVE') summary.totalOnLeave++
      summary.totalWorkingHours += r.workingHours || 0
      summary.totalOvertime += r.overtime || 0
    })

    return { message: 'Attendance report generated', data: { period: { startDate: query.startDate, endDate: query.endDate }, summary, records } }
  }

  async getLeaveReport(query: { startDate: string; endDate: string; departmentId?: string }) {
    const where: any = { createdAt: { gte: new Date(query.startDate), lte: new Date(query.endDate) } }
    if (query.departmentId) where.user = { departmentId: query.departmentId }

    const leaves = await this.prisma.leave.findMany({
      where,
      include: {
        user: { select: { id: true, firstName: true, lastName: true, employeeId: true, department: { select: { name: true } } } },
        approvedBy: { select: { id: true, firstName: true, lastName: true } },
      },
      orderBy: { createdAt: 'desc' },
    })

    const summary = {
      total: leaves.length,
      approved: leaves.filter((l) => l.status === 'APPROVED').length,
      rejected: leaves.filter((l) => l.status === 'REJECTED').length,
      pending: leaves.filter((l) => l.status === 'PENDING').length,
      byType: { SICK: 0, CASUAL: 0, EMERGENCY: 0, ANNUAL: 0 },
    }
    leaves.forEach((l) => { if (summary.byType[l.type] !== undefined) summary.byType[l.type]++ })

    return { message: 'Leave report generated', data: { period: query, summary, leaves } }
  }

  async getEmployeeReport(query: { departmentId?: string; status?: string }) {
    const where: any = {}
    if (query.departmentId) where.departmentId = query.departmentId
    if (query.status) where.status = query.status

    const employees = await this.prisma.user.findMany({
      where,
      select: {
        id: true, firstName: true, lastName: true, email: true, phone: true,
        employeeId: true, role: true, status: true, joinedAt: true,
        department: { select: { name: true } },
        designation: { select: { name: true } },
        _count: { select: { attendances: true, assignedTasks: true, leaves: true } },
      },
      orderBy: { createdAt: 'asc' },
    })

    return { message: 'Employee report generated', data: { total: employees.length, employees } }
  }

  async getTaskReport(query: { startDate?: string; endDate?: string; assignedToId?: string }) {
    const where: any = {}
    if (query.startDate || query.endDate) {
      where.createdAt = {}
      if (query.startDate) where.createdAt.gte = new Date(query.startDate)
      if (query.endDate) where.createdAt.lte = new Date(query.endDate)
    }
    if (query.assignedToId) where.assignedToId = query.assignedToId

    const tasks = await this.prisma.task.findMany({
      where,
      include: {
        assignedTo: { select: { id: true, firstName: true, lastName: true } },
        createdBy: { select: { id: true, firstName: true, lastName: true } },
      },
      orderBy: { createdAt: 'desc' },
    })

    const summary = {
      total: tasks.length,
      todo: tasks.filter((t) => t.status === 'TODO').length,
      inProgress: tasks.filter((t) => t.status === 'IN_PROGRESS').length,
      done: tasks.filter((t) => t.status === 'DONE').length,
      cancelled: tasks.filter((t) => t.status === 'CANCELLED').length,
      byPriority: { URGENT: 0, HIGH: 0, MEDIUM: 0, LOW: 0 },
    }
    tasks.forEach((t) => { if (summary.byPriority[t.priority] !== undefined) summary.byPriority[t.priority]++ })

    return { message: 'Task report generated', data: { summary, tasks } }
  }

  // ─── CSV Export ───────────────────────────────────────────

  async exportToCSV(type: string, query: any): Promise<{ filename: string; csv: string }> {
    if (type === 'attendance') {
      const result = await this.getAttendanceReport(query)
      const headers = ['Employee ID', 'Name', 'Department', 'Date', 'Check In', 'Check Out', 'Status', 'Working Hours', 'Is Late', 'Late Minutes']
      const rows = result.data.records.map((r: any) => [
        r.user?.employeeId || '',
        `${r.user?.firstName} ${r.user?.lastName}`,
        r.user?.department?.name || '',
        dayjs(r.date).format('YYYY-MM-DD'),
        r.checkIn ? dayjs(r.checkIn).format('HH:mm') : '',
        r.checkOut ? dayjs(r.checkOut).format('HH:mm') : '',
        r.status, r.workingHours || 0, r.isLate ? 'Yes' : 'No', r.lateMinutes || 0,
      ])
      const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
      return { filename: `attendance_${query.startDate}_${query.endDate}.csv`, csv }
    }

    if (type === 'leaves') {
      const result = await this.getLeaveReport(query)
      const headers = ['Employee ID', 'Name', 'Department', 'Type', 'Start Date', 'End Date', 'Days', 'Reason', 'Status']
      const rows = result.data.leaves.map((l: any) => [
        l.user?.employeeId || '',
        `${l.user?.firstName} ${l.user?.lastName}`,
        l.user?.department?.name || '',
        l.type, dayjs(l.startDate).format('YYYY-MM-DD'), dayjs(l.endDate).format('YYYY-MM-DD'),
        l.totalDays, `"${l.reason}"`, l.status,
      ])
      const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
      return { filename: `leaves_report.csv`, csv }
    }

    if (type === 'employees') {
      const result = await this.getEmployeeReport(query)
      const headers = ['Employee ID', 'First Name', 'Last Name', 'Email', 'Phone', 'Department', 'Designation', 'Role', 'Status', 'Joined']
      const rows = result.data.employees.map((e: any) => [
        e.employeeId || '', e.firstName, e.lastName, e.email, e.phone || '',
        e.department?.name || '', e.designation?.name || '',
        e.role, e.status, e.joinedAt ? dayjs(e.joinedAt).format('YYYY-MM-DD') : '',
      ])
      const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
      return { filename: `employees_report.csv`, csv }
    }

    return { filename: 'report.csv', csv: '' }
  }

  // ─── Excel Export ─────────────────────────────────────────

  async exportToExcel(type: string, query: any): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook()
    workbook.creator = 'ORBIWORK OS'
    workbook.created = new Date()

    const headerStyle: Partial<ExcelJS.Style> = {
      font: { bold: true, color: { argb: 'FFFFFFFF' } },
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2563EB' } },
      alignment: { horizontal: 'center' },
      border: { bottom: { style: 'thin' } },
    }

    if (type === 'attendance') {
      const result = await this.getAttendanceReport(query)
      const sheet = workbook.addWorksheet('Attendance Report')

      sheet.columns = [
        { header: 'Employee ID', key: 'empId', width: 14 },
        { header: 'Name', key: 'name', width: 22 },
        { header: 'Department', key: 'dept', width: 18 },
        { header: 'Date', key: 'date', width: 14 },
        { header: 'Check In', key: 'checkIn', width: 12 },
        { header: 'Check Out', key: 'checkOut', width: 12 },
        { header: 'Status', key: 'status', width: 12 },
        { header: 'Working Hours', key: 'hours', width: 15 },
        { header: 'Late', key: 'late', width: 8 },
        { header: 'Late Minutes', key: 'lateMin', width: 14 },
      ]

      sheet.getRow(1).eachCell((cell) => Object.assign(cell, headerStyle))

      result.data.records.forEach((r: any) => {
        const row = sheet.addRow({
          empId: r.user?.employeeId || '',
          name: `${r.user?.firstName} ${r.user?.lastName}`,
          dept: r.user?.department?.name || '',
          date: dayjs(r.date).format('YYYY-MM-DD'),
          checkIn: r.checkIn ? dayjs(r.checkIn).format('HH:mm') : '',
          checkOut: r.checkOut ? dayjs(r.checkOut).format('HH:mm') : '',
          status: r.status,
          hours: r.workingHours || 0,
          late: r.isLate ? 'Yes' : 'No',
          lateMin: r.lateMinutes || 0,
        })

        const statusCell = row.getCell('status')
        if (r.status === 'PRESENT') statusCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1FAE5' } }
        else if (r.status === 'ABSENT') statusCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } }
        else if (r.status === 'LATE') statusCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF9C3' } }
      })

      // Summary sheet
      const summarySheet = workbook.addWorksheet('Summary')
      summarySheet.addRow(['ORBIWORK OS — Attendance Report Summary'])
      summarySheet.addRow([`Period: ${query.startDate} to ${query.endDate}`])
      summarySheet.addRow([])
      Object.entries(result.data.summary).forEach(([k, v]) => {
        summarySheet.addRow([k.replace(/([A-Z])/g, ' $1').trim(), v])
      })
    }

    if (type === 'leaves') {
      const result = await this.getLeaveReport(query)
      const sheet = workbook.addWorksheet('Leave Report')
      sheet.columns = [
        { header: 'Employee ID', key: 'empId', width: 14 },
        { header: 'Name', key: 'name', width: 22 },
        { header: 'Department', key: 'dept', width: 18 },
        { header: 'Type', key: 'type', width: 12 },
        { header: 'Start Date', key: 'start', width: 14 },
        { header: 'End Date', key: 'end', width: 14 },
        { header: 'Days', key: 'days', width: 8 },
        { header: 'Status', key: 'status', width: 12 },
        { header: 'Reason', key: 'reason', width: 30 },
      ]
      sheet.getRow(1).eachCell((cell) => Object.assign(cell, headerStyle))
      result.data.leaves.forEach((l: any) => {
        sheet.addRow({
          empId: l.user?.employeeId || '', name: `${l.user?.firstName} ${l.user?.lastName}`,
          dept: l.user?.department?.name || '', type: l.type,
          start: dayjs(l.startDate).format('YYYY-MM-DD'), end: dayjs(l.endDate).format('YYYY-MM-DD'),
          days: l.totalDays, status: l.status, reason: l.reason,
        })
      })
    }

    if (type === 'employees') {
      const result = await this.getEmployeeReport(query)
      const sheet = workbook.addWorksheet('Employees')
      sheet.columns = [
        { header: 'Employee ID', key: 'empId', width: 14 },
        { header: 'First Name', key: 'first', width: 16 },
        { header: 'Last Name', key: 'last', width: 16 },
        { header: 'Email', key: 'email', width: 28 },
        { header: 'Phone', key: 'phone', width: 16 },
        { header: 'Department', key: 'dept', width: 18 },
        { header: 'Designation', key: 'desig', width: 20 },
        { header: 'Role', key: 'role', width: 14 },
        { header: 'Status', key: 'status', width: 12 },
        { header: 'Joined', key: 'joined', width: 14 },
      ]
      sheet.getRow(1).eachCell((cell) => Object.assign(cell, headerStyle))
      result.data.employees.forEach((e: any) => {
        sheet.addRow({
          empId: e.employeeId || '', first: e.firstName, last: e.lastName,
          email: e.email, phone: e.phone || '',
          dept: e.department?.name || '', desig: e.designation?.name || '',
          role: e.role, status: e.status,
          joined: e.joinedAt ? dayjs(e.joinedAt).format('YYYY-MM-DD') : '',
        })
      })
    }

    return workbook.xlsx.writeBuffer() as unknown as Promise<Buffer>
  }

  // ─── PDF Export ───────────────────────────────────────────

  async exportToPDF(type: string, query: any): Promise<Buffer> {
    return new Promise(async (resolve, reject) => {
      const chunks: Buffer[] = []
      const doc = new PDFDocument({ margin: 40, size: 'A4' })

      doc.on('data', (chunk) => chunks.push(chunk))
      doc.on('end', () => resolve(Buffer.concat(chunks)))
      doc.on('error', reject)

      // Header
      doc.rect(0, 0, doc.page.width, 60).fill('#2563EB')
      doc.fillColor('white').fontSize(18).font('Helvetica-Bold')
        .text('ORBIWORK OS', 40, 18)
      doc.fontSize(10).font('Helvetica')
        .text(`${type.toUpperCase()} REPORT`, 40, 40)

      doc.fillColor('#1e293b').moveDown(3)

      if (type === 'attendance') {
        const result = await this.getAttendanceReport(query)

        doc.fontSize(12).font('Helvetica-Bold').text('Attendance Report', 40, 80)
        doc.fontSize(9).font('Helvetica').fillColor('#64748b')
          .text(`Period: ${query.startDate} to ${query.endDate}`, 40, 98)

        // Summary boxes
        const summary = result.data.summary
        const boxes = [
          { label: 'Total Records', value: summary.totalDays, color: '#2563EB' },
          { label: 'Present', value: summary.totalPresent, color: '#16a34a' },
          { label: 'Absent', value: summary.totalAbsent, color: '#dc2626' },
          { label: 'Late', value: summary.totalLate, color: '#d97706' },
        ]
        boxes.forEach((box, i) => {
          const x = 40 + i * 120
          doc.rect(x, 115, 110, 50).fillAndStroke('#f8fafc', '#e2e8f0')
          doc.fillColor(box.color).fontSize(18).font('Helvetica-Bold').text(String(box.value), x + 8, 125)
          doc.fillColor('#64748b').fontSize(8).font('Helvetica').text(box.label, x + 8, 147)
        })

        // Table
        doc.moveDown()
        const tableTop = 180
        const headers = ['Employee', 'Date', 'Check In', 'Check Out', 'Hours', 'Status']
        const colWidths = [120, 70, 60, 65, 50, 70]
        let x = 40

        doc.rect(40, tableTop, 515, 18).fill('#1e293b')
        doc.fillColor('white').fontSize(8).font('Helvetica-Bold')
        headers.forEach((h, i) => { doc.text(h, x + 4, tableTop + 5, { width: colWidths[i] }); x += colWidths[i] })

        let y = tableTop + 20
        result.data.records.slice(0, 40).forEach((r: any, idx) => {
          if (y > 750) { doc.addPage(); y = 40 }
          if (idx % 2 === 0) doc.rect(40, y - 2, 515, 16).fill('#f8fafc')
          doc.fillColor('#1e293b').fontSize(7.5).font('Helvetica')
          x = 40
          const cols = [
            `${r.user?.firstName} ${r.user?.lastName}`,
            dayjs(r.date).format('DD/MM/YY'),
            r.checkIn ? dayjs(r.checkIn).format('HH:mm') : '—',
            r.checkOut ? dayjs(r.checkOut).format('HH:mm') : '—',
            r.workingHours ? `${r.workingHours}h` : '—',
            r.status,
          ]
          cols.forEach((col, i) => { doc.text(col, x + 4, y, { width: colWidths[i] }); x += colWidths[i] })
          y += 16
        })
      }

      if (type === 'employees') {
        const result = await this.getEmployeeReport(query)
        doc.fontSize(12).font('Helvetica-Bold').text('Employee Report', 40, 80)
        doc.fontSize(9).font('Helvetica').fillColor('#64748b').text(`Total Employees: ${result.data.total}`, 40, 98)

        const tableTop = 120
        const headers = ['Employee ID', 'Name', 'Department', 'Role', 'Status', 'Joined']
        const colWidths = [80, 120, 110, 90, 70, 80]
        let x = 40

        doc.rect(40, tableTop, 550, 18).fill('#1e293b')
        doc.fillColor('white').fontSize(8).font('Helvetica-Bold')
        headers.forEach((h, i) => { doc.text(h, x + 4, tableTop + 5, { width: colWidths[i] }); x += colWidths[i] })

        let y = tableTop + 20
        result.data.employees.forEach((e: any, idx) => {
          if (y > 750) { doc.addPage(); y = 40 }
          if (idx % 2 === 0) doc.rect(40, y - 2, 550, 16).fill('#f8fafc')
          doc.fillColor('#1e293b').fontSize(7.5).font('Helvetica')
          x = 40
          const cols = [
            e.employeeId || '', `${e.firstName} ${e.lastName}`,
            e.department?.name || '—', e.role.replace('_', ' '),
            e.status, e.joinedAt ? dayjs(e.joinedAt).format('DD/MM/YY') : '—',
          ]
          cols.forEach((col, i) => { doc.text(col, x + 4, y, { width: colWidths[i] }); x += colWidths[i] })
          y += 16
        })
      }

      // Footer
      doc.fontSize(8).fillColor('#94a3b8').font('Helvetica')
        .text(`Generated by ORBIWORK OS on ${dayjs().format('DD MMM YYYY HH:mm')}`, 40, doc.page.height - 30)

      doc.end()
    })
  }
}
