import { IsString, IsOptional, IsDateString, IsEnum } from 'class-validator'
import { AttendanceStatus } from '@prisma/client'

export class CheckInDto {
  @IsOptional()
  @IsString()
  note?: string
}

export class CheckOutDto {
  @IsOptional()
  @IsString()
  note?: string
}

export class AttendanceQueryDto {
  @IsOptional()
  @IsDateString()
  date?: string

  @IsOptional()
  @IsDateString()
  startDate?: string

  @IsOptional()
  @IsDateString()
  endDate?: string

  @IsOptional()
  @IsString()
  userId?: string

  @IsOptional()
  @IsEnum(AttendanceStatus)
  status?: AttendanceStatus

  @IsOptional()
  page?: number

  @IsOptional()
  limit?: number
}
