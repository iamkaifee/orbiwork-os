import { Controller, Get, Query, Res, UseGuards } from '@nestjs/common'
import { ApiTags, ApiBearerAuth, ApiOperation, ApiQuery } from '@nestjs/swagger'
import { Role } from '@prisma/client'
import { Response } from 'express'
import { ReportsService } from './reports.service'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { RolesGuard } from '../auth/guards/roles.guard'
import { Roles } from '../auth/decorators/roles.decorator'

@ApiTags('Reports')
@ApiBearerAuth()
@Controller('api/v1/reports')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.SUPER_ADMIN, Role.HR_MANAGER)
export class ReportsController {
  constructor(private reportsService: ReportsService) {}

  @Get('attendance')
  @ApiOperation({ summary: 'Get attendance report' })
  getAttendanceReport(@Query() query: any) {
    return this.reportsService.getAttendanceReport(query)
  }

  @Get('leaves')
  @ApiOperation({ summary: 'Get leave report' })
  getLeaveReport(@Query() query: any) {
    return this.reportsService.getLeaveReport(query)
  }

  @Get('employees')
  @ApiOperation({ summary: 'Get employee report' })
  getEmployeeReport(@Query() query: any) {
    return this.reportsService.getEmployeeReport(query)
  }

  @Get('tasks')
  @ApiOperation({ summary: 'Get task report' })
  getTaskReport(@Query() query: any) {
    return this.reportsService.getTaskReport(query)
  }

  @Get('export/csv')
  @ApiOperation({ summary: 'Export report as CSV' })
  @ApiQuery({ name: 'type', enum: ['attendance', 'leaves', 'employees'] })
  async exportCSV(@Query() query: any, @Res() res: Response) {
    const { type, ...rest } = query
    const result = await this.reportsService.exportToCSV(type, rest)
    res.setHeader('Content-Type', 'text/csv; charset=utf-8')
    res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`)
    res.send('﻿' + result.csv)
  }

  @Get('export/excel')
  @ApiOperation({ summary: 'Export report as Excel (.xlsx)' })
  @ApiQuery({ name: 'type', enum: ['attendance', 'leaves', 'employees'] })
  async exportExcel(@Query() query: any, @Res() res: Response) {
    const { type, ...rest } = query
    const buffer = await this.reportsService.exportToExcel(type, rest)
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    res.setHeader('Content-Disposition', `attachment; filename="${type}_report.xlsx"`)
    res.send(buffer)
  }

  @Get('export/pdf')
  @ApiOperation({ summary: 'Export report as PDF' })
  @ApiQuery({ name: 'type', enum: ['attendance', 'employees'] })
  async exportPDF(@Query() query: any, @Res() res: Response) {
    const { type, ...rest } = query
    const buffer = await this.reportsService.exportToPDF(type, rest)
    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Disposition', `attachment; filename="${type}_report.pdf"`)
    res.send(buffer)
  }
}
