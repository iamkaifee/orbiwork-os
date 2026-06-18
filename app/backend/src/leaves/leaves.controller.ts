import { Controller, Get, Post, Body, Param, Query, UseGuards } from '@nestjs/common'
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger'
import { Role } from '@prisma/client'
import { LeavesService } from './leaves.service'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { RolesGuard } from '../auth/guards/roles.guard'
import { Roles } from '../auth/decorators/roles.decorator'
import { CurrentUser } from '../auth/decorators/current-user.decorator'

@ApiTags('Leaves')
@ApiBearerAuth()
@Controller('api/v1/leaves')
@UseGuards(JwtAuthGuard, RolesGuard)
export class LeavesController {
  constructor(private leavesService: LeavesService) {}

  @Post()
  @ApiOperation({ summary: 'Request leave' })
  request(
    @CurrentUser('id') userId: string,
    @Body() dto: { type: string; startDate: string; endDate: string; reason: string },
  ) {
    return this.leavesService.request(userId, dto)
  }

  @Get('my')
  @ApiOperation({ summary: 'Get my leaves' })
  getMyLeaves(@CurrentUser('id') userId: string, @Query() query: any) {
    return this.leavesService.getMyLeaves(userId, query)
  }

  @Get()
  @Roles(Role.SUPER_ADMIN, Role.HR_MANAGER)
  @ApiOperation({ summary: 'Get all leaves' })
  findAll(@Query() query: any) {
    return this.leavesService.findAll(query)
  }

  @Post(':id/approve')
  @Roles(Role.SUPER_ADMIN, Role.HR_MANAGER)
  @ApiOperation({ summary: 'Approve leave' })
  approve(@Param('id') id: string, @CurrentUser('id') adminId: string) {
    return this.leavesService.approve(id, adminId)
  }

  @Post(':id/reject')
  @Roles(Role.SUPER_ADMIN, Role.HR_MANAGER)
  @ApiOperation({ summary: 'Reject leave' })
  reject(
    @Param('id') id: string,
    @CurrentUser('id') adminId: string,
    @Body() body: { reason: string },
  ) {
    return this.leavesService.reject(id, adminId, body.reason)
  }
}
