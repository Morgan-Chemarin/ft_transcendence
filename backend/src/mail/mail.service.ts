import { Injectable } from '@nestjs/common';
import { Resend } from 'resend';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class MailService {
  private resend: Resend;

  constructor(private configService: ConfigService) {
    this.resend = new Resend(this.configService.get('RESEND_API_KEY'));
  }

  // TODO: Fix this (no more console.log)
  async sendVerificationEmail(to: string, token: string) {
    const verificationUrl = `${this.configService.get('FRONTEND_URL')}/verify-email?token=${token}`;
    const recipient = this.configService.get('TEST_EMAIL');

    console.log('Destinataire :', to);
    console.log('URL :', verificationUrl);

    try {
      const result = await this.resend.emails.send({
        from: 'Transcendance <onboarding@resend.dev>',
        to: recipient,
        subject: 'Verify Your Email Address',
        html: `<h2>Welcome to the game!</h2>
		  <p>To activate your account, click the link below:</p>
		  <a href="${verificationUrl}" style="background: #000; color: #fff; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
			Verify My Email
		  </a>
		  <p>This link will expire in 24 hours.</p>
		  <p>If you did not create an account, please ignore this email.</p>`,
      });
  
      console.log('Résultat Resend :', JSON.stringify(result));
    } catch (error) {
      console.error('Erreur Resend :', error);
    }
  }

  async sendPasswordResetEmail(to: string, token: string) {
    const resetUrl = `${this.configService.get('FRONTEND_URL')}/reset-password?token=${token}`;
    const recipient = this.configService.get('TEST_EMAIL');

    console.log('Destinataire :', to);
    console.log('URL :', resetUrl);

    try {
      const result = await this.resend.emails.send({
        from: 'Transcendance <onboarding@resend.dev>',
        to: recipient,
        subject: 'Reset Your Password',
        html: `<h2>Password Reset Request</h2>
		  <p>To reset your password, click the link below:</p>
		  <a href="${resetUrl}" style="background: #dc3545; color: #fff; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
			Reset My Password
		  </a>
		  <p>This link will expire in 1 hour.</p>
		  <p>If you did not request a password reset, please ignore this email.</p>`,
      });

      console.log('Résultat Resend :', JSON.stringify(result));
    } catch (error) {
      console.error('Erreur Resend :', error);
    }
  }
}
