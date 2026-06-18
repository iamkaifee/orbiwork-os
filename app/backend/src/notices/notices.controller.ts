import { Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards } from '@nestjs/common'
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger'
import { Role } from '@prisma/client'
import { NoticesService } from './notices.service'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { RolesGuard } from '../auth/guards/roles.guard'
import { Roles } from '../auth/decorators/roles.decorator'
import { CurrentUser } from '../auth/decorators/current-user.decorator'

@ApiTags('Notices')
@ApiBearerAuth()
@Controller('api/v1/notices')
@UseGuards(JwtAuthGuard, RolesGuard)
export class NoticesController {
  constructor(private noticesService: NoticesService) {}

  @Post()
  @Roles(Role.SUPER_ADMIN, Role.HR_MANAGER)
  @ApiOperation({ summary: 'Create notice' })
  create(@Body() dto: any, @CurrentUser('id') userId: string) {
    return this.noticesService.create(dto, userId)
  }

  @Get()
  @ApiOperation({ summary: 'Get all notices' })
  findAll(@Query() query: any) {
    return this.noticesService.findAll(query)
  }

  @Put(':id')
  @Roles(Role.SUPER_ADMIN, Role.HR_MANAGER)
  @ApiOperation({ summary: 'Update notice' })
  update(@Param('id') id: string, @Body() dto: any) {
    return this.noticesService.update(id, dto)
  }

  @Delete(':id')
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Delete notice' })
  remove(@Param('id') id: string) {
    return this.noticesService.remove(id)
  }
}
