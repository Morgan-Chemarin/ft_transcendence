import { Injectable, Logger } from '@nestjs/common';
import { Resend } from 'resend';
import * as nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import { ConfigService } from '@nestjs/config';
import { getRequestId } from 'src/common/context/request.context';

const RESEND_FROM = 'Transcendance <onboarding@resend.dev>';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  private readonly transport: string;
  private readonly from: string;
  private resend: Resend;
  private smtp: Transporter;

  constructor(private configService: ConfigService) {
    this.transport = this.configService.get('MAIL_TRANSPORT') ?? 'maildev';
    this.from =
      this.configService.get('MAIL_FROM') ??
      'Transcendance <no-reply@transcendence.local>';
    this.resend = new Resend(this.configService.get('RESEND_API_KEY'));
    this.smtp = nodemailer.createTransport({
      host: this.configService.get('MAIL_HOST') ?? 'maildev',
      port: Number(this.configService.get('MAIL_PORT') ?? 1025),
      secure: false,
      ignoreTLS: true,
    });
  }

  private async send(to: string, subject: string, html: string) {
    const rid = getRequestId();
    this.logger.log(`[${rid}] Sending "${subject}" via ${this.transport}`);
    try {
      if (this.transport === 'resend') {
        const result = await this.resend.emails.send({
          from: RESEND_FROM,
          to,
          subject,
          html,
        });
        if (result.error) {
          this.logger.error(
            `[${rid}] Resend API error: ${result.error.message}`,
          );
          return;
        }
        this.logger.log(`[${rid}] Sent (Resend ID: ${result.data?.id})`);
      } else {
        const info = await this.smtp.sendMail({
          from: this.from,
          to,
          subject,
          html,
        });
        this.logger.log(`[${rid}] Sent (SMTP ID: ${info.messageId})`);
        this.logger.debug(token); // TODO: del debug
      }
    } catch (error) {
      this.logger.error(
        `[${rid}] Failed to send email`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  async sendVerificationEmail(to: string, token: string) {
    const verificationUrl = `${this.configService.get('FRONTEND_URL')}/verify-email?token=${token}`;
    await this.send(
      to,
      'Verify Your Email Address',
      `<h2>Welcome to the game!</h2>
		  <p>To activate your account, click the link below:</p>
		  <a href="${verificationUrl}" style="background: #000; color: #fff; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
			Verify My Email
		  </a>
		  <p>This link will expire in 24 hours.</p>
		  <p>If you did not create an account, please ignore this email.</p>`,
    );
  }

  async sendPasswordResetEmail(to: string, token: string) {
    const resetUrl = `${this.configService.get('FRONTEND_URL')}/reset-password?token=${token}`;
    await this.send(
      to,
      'Reset Your Password',
      `<h2>Password Reset Request</h2>
		  <p>To reset your password, click the link below:</p>
		  <a href="${resetUrl}" style="background: #dc3545; color: #fff; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
			Reset My Password
		  </a>
		  <p>This link will expire in 1 hour.</p>
		  <p>If you did not request a password reset, please ignore this email.</p>`,
    );
  }

  async sendDataExportEmail(to: string) {
    await this.send(
      to,
      'Your data export is ready',
      `<h2>Your data export</h2>
		  <p>We generated a copy of the personal data we hold about your account, as you requested.</p>
		  <p>If you did not make this request, please secure your account and contact us.</p>`,
    );
  }

  async sendAccountDeletedEmail(to: string) {
    await this.send(
      to,
      'Your account has been deleted',
      `<h2>Your account has been deleted</h2>
		  <p>Your account was anonymised and your personal data erased, as you requested.</p>
		  <p>Game results are kept in anonymised form to preserve your opponents' match history.</p>
		  <p>If you did not make this request, please contact us immediately.</p>`,
    );
  }
}
