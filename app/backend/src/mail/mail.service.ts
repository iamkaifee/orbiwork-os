import { Injectable, Logger } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import * as nodemailer from 'nodemailer'

@Injectable()
export class MailService {
  private transporter: nodemailer.Transporter
  private readonly logger = new Logger(MailService.name)

  constructor(private config: ConfigService) {
    this.transporter = nodemailer.createTransport({
      host: config.get('smtp.host'),
      port: config.get('smtp.port'),
      secure: false,
      auth: {
        user: config.get('smtp.user'),
        pass: config.get('smtp.pass'),
      },
    })
  }

  async sendAccessCode(email: string, name: string, code: string, expiresIn: number) {
    try {
      await this.transporter.sendMail({
        from: this.config.get('smtp.from'),
        to: email,
        subject: 'ORBIWORK OS — Office Entry Access Code',
        html: `
          <div style="font-family:sans-serif;max-width:480px;margin:auto;padding:32px;background:#f8fafc;border-radius:12px;">
            <h2 style="color:#1e293b;margin-bottom:8px;">Office Entry Approved</h2>
            <p style="color:#64748b;">Hi ${name}, your entry request has been approved.</p>
            <div style="background:#fff;border:2px solid #3b82f6;border-radius:12px;padding:24px;text-align:center;margin:24px 0;">
              <p style="color:#64748b;margin:0 0 8px;">Your Access Code</p>
              <h1 style="color:#3b82f6;font-size:40px;letter-spacing:8px;margin:0;">${code}</h1>
              <p style="color:#94a3b8;font-size:13px;margin:8px 0 0;">Valid for ${expiresIn} minutes only</p>
            </div>
            <p style="color:#64748b;font-size:13px;">Do not share this code with anyone. It can only be used once.</p>
          </div>
        `,
      })
    } catch (err) {
      this.logger.error(`Failed to send access code email to ${email}: ${err.message}`)
    }
  }

  async sendNotification(email: string, name: string, subject: string, message: string) {
    try {
      await this.transporter.sendMail({
        from: this.config.get('smtp.from'),
        to: email,
        subject: `ORBIWORK OS — ${subject}`,
        html: `
          <div style="font-family:sans-serif;max-width:480px;margin:auto;padding:32px;background:#f8fafc;border-radius:12px;">
            <h2 style="color:#1e293b;">${subject}</h2>
            <p style="color:#64748b;">Hi ${name},</p>
            <p style="color:#334155;">${message}</p>
            <hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0;" />
            <p style="color:#94a3b8;font-size:12px;">ORBIWORK OS — Office Management System</p>
          </div>
        `,
      })
    } catch (err) {
      this.logger.error(`Failed to send notification email: ${err.message}`)
    }
  }
}
