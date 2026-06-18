import { Controller, Get, Post, Param, Query, UseGuards } from '@nestjs/common'
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger'
import { Role } from '@prisma/client'
import { DashboardService } from './dashboard.service'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { RolesGuard } from '../auth/guards/roles.guard'
import { Roles } from '../auth/decorators/roles.decorator'
import { CurrentUser } from '../auth/decorators/current-user.decorator'

@ApiTags('Dashboard')
@ApiBearerAuth()
@Controller('api/v1/dashboard')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DashboardController {
  constructor(private dashboardService: DashboardService) {}

  @Get('stats')
  @Roles(Role.SUPER_ADMIN, Role.HR_MANAGER)
  @ApiOperation({ summary: 'Get dashboard stats' })
  getStats() {
    return this.dashboardService.getStats()
  }

  @Get('attendance-chart')
  @ApiOperation({ summary: 'Get weekly attendance chart data' })
  getAttendanceChart() {
    return this.dashboardService.getAttendanceChart()
  }

  @Get('present-employees')
  @Roles(Role.SUPER_ADMIN, Role.HR_MANAGER)
  @ApiOperation({ summary: 'Get currently present employees' })
  getPresentEmployees() {
    return this.dashboardService.getPresentEmployees()
  }

  @Get('audit-logs')
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get audit logs' })
  getAuditLogs(@Query() query: any) {
    return this.dashboardService.getAuditLogs(query)
  }

  @Get('notifications')
  @ApiOperation({ summary: 'Get my notifications' })
  getNotifications(@CurrentUser('id') userId: string) {
    return this.dashboardService.getNotifications(userId)
  }

  @Post('notifications/:id/read')
  @ApiOperation({ summary: 'Mark notification as read' })
  markRead(@Param('id') id: string, @CurrentUser('id') userId: string) {
    return this.dashboardService.markNotificationRead(id, userId)
  }

  @Post('notifications/read-all')
  @ApiOperation({ summary: 'Mark all notifications as read' })
  markAllRead(@CurrentUser('id') userId: string) {
    return this.dashboardService.markAllNotificationsRead(userId)
  }
}
