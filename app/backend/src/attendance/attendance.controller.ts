import { Controller, Get, Post, Body, Query, Req, UseGuards } from '@nestjs/common'
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger'
import { Role } from '@prisma/client'
import { Request } from 'express'
import { AttendanceService } from './attendance.service'
import { AttendanceQueryDto } from './dto/attendance.dto'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { RolesGuard } from '../auth/guards/roles.guard'
import { Roles } from '../auth/decorators/roles.decorator'
import { CurrentUser } from '../auth/decorators/current-user.decorator'

@ApiTags('Attendance')
@ApiBearerAuth()
@Controller('api/v1/attendance')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AttendanceController {
  constructor(private attendanceService: AttendanceService) {}

  @Post('check-in')
  @ApiOperation({ summary: 'Employee check-in' })
  checkIn(
    @CurrentUser('id') userId: string,
    @Body() body: { note?: string },
    @Req() req: Request,
  ) {
    return this.attendanceService.checkIn(userId, body.note, req.ip)
  }

  @Post('check-out')
  @ApiOperation({ summary: 'Employee check-out' })
  checkOut(
    @CurrentUser('id') userId: string,
    @Body() body: { note?: string },
    @Req() req: Request,
  ) {
    return this.attendanceService.checkOut(userId, body.note, req.ip)
  }

  @Get('today')
  @ApiOperation({ summary: 'Get my today attendance status' })
  getTodayStatus(@CurrentUser('id') userId: string) {
    return this.attendanceService.getTodayStatus(userId)
  }

  @Get('my')
  @ApiOperation({ summary: 'Get my attendance history' })
  getMyAttendance(@CurrentUser('id') userId: string, @Query() query: AttendanceQueryDto) {
    return this.attendanceService.getMyAttendance(userId, query)
  }

  @Get()
  @Roles(Role.SUPER_ADMIN, Role.HR_MANAGER)
  @ApiOperation({ summary: 'Get all attendance records' })
  getAll(@Query() query: AttendanceQueryDto) {
    return this.attendanceService.getAttendanceList(query)
  }

  @Get('summary/daily')
  @Roles(Role.SUPER_ADMIN, Role.HR_MANAGER)
  @ApiOperation({ summary: 'Get daily attendance summary' })
  getDailySummary(@Query('date') date?: string) {
    return this.attendanceService.getDailySummary(date)
  }

  @Get('chart/weekly')
  @ApiOperation({ summary: 'Get weekly attendance chart data' })
  getWeeklyChart() {
    return this.attendanceService.getWeeklyChart()
  }
}
