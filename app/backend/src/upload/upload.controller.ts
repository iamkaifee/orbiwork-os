import {
  Controller,
  Post,
  UseInterceptors,
  UploadedFiles,
  UseGuards,
  BadRequestException,
} from '@nestjs/common'
import { FilesInterceptor } from '@nestjs/platform-express'
import { ApiTags, ApiBearerAuth, ApiOperation, ApiConsumes } from '@nestjs/swagger'
import { diskStorage } from 'multer'
import { extname, join } from 'path'
import { v4 as uuidv4 } from 'uuid'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { RolesGuard } from '../auth/guards/roles.guard'

const ALLOWED_TYPES = ['.jpg', '.jpeg', '.png', '.gif', '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.txt', '.zip']
const MAX_SIZE = 10 * 1024 * 1024 // 10MB

@ApiTags('Upload')
@ApiBearerAuth()
@Controller('api/v1/upload')
@UseGuards(JwtAuthGuard, RolesGuard)
export class UploadController {
  @Post('files')
  @ApiOperation({ summary: 'Upload files (max 5 files, 10MB each)' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FilesInterceptor('files', 5, {
      storage: diskStorage({
        destination: join(process.cwd(), 'uploads'),
        filename: (req, file, cb) => {
          const ext = extname(file.originalname).toLowerCase()
          cb(null, `${uuidv4()}${ext}`)
        },
      }),
      fileFilter: (req, file, cb) => {
        const ext = extname(file.originalname).toLowerCase()
        if (!ALLOWED_TYPES.includes(ext)) {
          return cb(new BadRequestException(`File type ${ext} not allowed`), false)
        }
        cb(null, true)
      },
      limits: { fileSize: MAX_SIZE },
    }),
  )
  uploadFiles(@UploadedFiles() files: Express.Multer.File[]) {
    if (!files || files.length === 0) throw new BadRequestException('No files uploaded')

    const urls = files.map((f) => `/uploads/${f.filename}`)
    return {
      message: `${files.length} file(s) uploaded successfully`,
      data: { urls, files: files.map((f) => ({ name: f.originalname, url: `/uploads/${f.filename}`, size: f.size })) },
    }
  }
}
