import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Users')
@ApiBearerAuth()
@Controller('api/v1/users')
@UseGuards(JwtAuthGuard, RolesGuard)
export class UsersController {
  constructor(private usersService: UsersService) {}

  @Get()
  @Roles(Role.SUPER_ADMIN, Role.HR_MANAGER)
  @ApiOperation({ summary: 'Get all users' })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'role', required: false })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'departmentId', required: false })
  findAll(@Query() query: any) {
    return this.usersService.findAll(query);
  }

  @Get('departments')
  @ApiOperation({ summary: 'Get all departments with designations' })
  getDepartments() {
    return this.usersService.getDepartments();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get user by ID' })
  findOne(@Param('id') id: string) {
    return this.usersService.findOne(id);
  }

  @Post()
  @Roles(Role.SUPER_ADMIN, Role.HR_MANAGER)
  @ApiOperation({ summary: 'Create new employee' })
  create(@Body() dto: CreateUserDto, @CurrentUser('id') adminId: string) {
    return this.usersService.create(dto, adminId);
  }

  @Put(':id')
  @Roles(Role.SUPER_ADMIN, Role.HR_MANAGER)
  @ApiOperation({ summary: 'Update user' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateUserDto,
    @CurrentUser('id') adminId: string,
  ) {
    return this.usersService.update(id, dto, adminId);
  }

  @Delete(':id')
  @Roles(Role.SUPER_ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Deactivate user' })
  remove(@Param('id') id: string, @CurrentUser('id') adminId: string) {
    return this.usersService.remove(id, adminId);
  }

  @Post('departments')
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Create department' })
  createDepartment(@Body() body: { name: string; description?: string }) {
    return this.usersService.createDepartment(body.name, body.description);
  }

  @Patch('departments/:id')
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Update department' })
  updateDepartment(@Param('id') id: string, @Body() body: { name: string }) {
    return this.usersService.updateDepartment(id, body.name);
  }

  @Delete('departments/:id')
  @Roles(Role.SUPER_ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete department' })
  deleteDepartment(@Param('id') id: string) {
    return this.usersService.deleteDepartment(id);
  }

  @Post('designations')
  @Roles(Role.SUPER_ADMIN, Role.HR_MANAGER)
  @ApiOperation({ summary: 'Create designation' })
  createDesignation(@Body() body: { name: string; departmentId: string }) {
    return this.usersService.createDesignation(body.name, body.departmentId);
  }

  @Patch('designations/:id')
  @Roles(Role.SUPER_ADMIN, Role.HR_MANAGER)
  @ApiOperation({ summary: 'Update designation' })
  updateDesignation(@Param('id') id: string, @Body() body: { name: string }) {
    return this.usersService.updateDesignation(id, body.name);
  }

  @Delete('designations/:id')
  @Roles(Role.SUPER_ADMIN, Role.HR_MANAGER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete designation' })
  deleteDesignation(@Param('id') id: string) {
    return this.usersService.deleteDesignation(id);
  }
}
