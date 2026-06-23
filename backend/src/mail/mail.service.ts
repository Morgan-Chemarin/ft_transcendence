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
    const apiKey = this.configService.get('RESEND_API_KEY');
  
    console.log('API Key présente :', !!apiKey);
    console.log('Destinataire :', recipient);
    console.log('URL :', verificationUrl);

    try {
      const result = await this.resend.emails.send({
        from: 'Transcendance <onboarding@resend.dev>',
        to: recipient,
        subject: 'Verify Your Email Address',
        html: `<h2>Test</h2><a href="${verificationUrl}">Verify</a>`,
      });
  
      console.log('Résultat Resend :', JSON.stringify(result));
    } catch (error) {
      console.error('Erreur Resend :', error);
    }
  }
}
