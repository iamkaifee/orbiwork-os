import { Controller, Get, Post, Body, Param, Query, Req, UseGuards } from '@nestjs/common'
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger'
import { Role } from '@prisma/client'
import { Request } from 'express'
import { EntryExitService } from './entry-exit.service'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { RolesGuard } from '../auth/guards/roles.guard'
import { Roles } from '../auth/decorators/roles.decorator'
import { CurrentUser } from '../auth/decorators/current-user.decorator'

@ApiTags('Entry & Exit')
@ApiBearerAuth()
@Controller('api/v1/entry-exit')
@UseGuards(JwtAuthGuard, RolesGuard)
export class EntryExitController {
  constructor(private service: EntryExitService) {}

  // ─── Employee actions ───
  @Post('entry/request')
  @ApiOperation({ summary: 'Request office entry' })
  requestEntry(
    @CurrentUser('id') userId: string,
    @Body() body: { note?: string },
    @Req() req: Request,
  ) {
    return this.service.requestEntry(userId, body.note, req.ip)
  }

  @Post('entry/verify')
  @ApiOperation({ summary: 'Verify access code to enter office' })
  verifyCode(
    @CurrentUser('id') userId: string,
    @Body() body: { code: string },
    @Req() req: Request,
  ) {
    return this.service.verifyEntryCode(userId, body.code, req.ip)
  }

  @Post('exit/request')
  @ApiOperation({ summary: 'Request office exit' })
  requestExit(
    @CurrentUser('id') userId: string,
    @Body() body: { reason?: string },
    @Req() req: Request,
  ) {
    return this.service.requestExit(userId, body.reason, req.ip)
  }

  @Get('my')
  @ApiOperation({ summary: 'Get my entry/exit requests' })
  getMyRequests(@CurrentUser('id') userId: string) {
    return this.service.getMyRequests(userId)
  }

  // ─── Admin actions ───
  @Post('entry/:id/approve')
  @Roles(Role.SUPER_ADMIN, Role.HR_MANAGER)
  @ApiOperation({ summary: 'Approve entry request' })
  approveEntry(@Param('id') id: string, @CurrentUser('id') adminId: string) {
    return this.service.approveEntry(id, adminId)
  }

  @Post('entry/:id/reject')
  @Roles(Role.SUPER_ADMIN, Role.HR_MANAGER)
  @ApiOperation({ summary: 'Reject entry request' })
  rejectEntry(
    @Param('id') id: string,
    @CurrentUser('id') adminId: string,
    @Body() body: { reason: string },
  ) {
    return this.service.rejectEntry(id, adminId, body.reason)
  }

  @Post('exit/:id/approve')
  @Roles(Role.SUPER_ADMIN, Role.HR_MANAGER)
  @ApiOperation({ summary: 'Approve exit request' })
  approveExit(@Param('id') id: string, @CurrentUser('id') adminId: string, @Req() req: Request) {
    return this.service.approveExit(id, adminId, req.ip)
  }

  @Post('exit/:id/reject')
  @Roles(Role.SUPER_ADMIN, Role.HR_MANAGER)
  @ApiOperation({ summary: 'Reject exit request' })
  rejectExit(
    @Param('id') id: string,
    @CurrentUser('id') adminId: string,
    @Body() body: { reason: string },
  ) {
    return this.service.rejectExit(id, adminId, body.reason)
  }

  @Get('entry')
  @Roles(Role.SUPER_ADMIN, Role.HR_MANAGER)
  @ApiOperation({ summary: 'Get all entry requests' })
  getEntryRequests(@Query() query: any) {
    return this.service.getEntryRequests(query)
  }

  @Get('exit')
  @Roles(Role.SUPER_ADMIN, Role.HR_MANAGER)
  @ApiOperation({ summary: 'Get all exit requests' })
  getExitRequests(@Query() query: any) {
    return this.service.getExitRequests(query)
  }
}
