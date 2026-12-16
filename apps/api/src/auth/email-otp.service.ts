import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class EmailOtpService {
  private readonly logger = new Logger(EmailOtpService.name);

  private isValidHeaderToken(value: string): boolean {
    return value.length > 0 && !/[\r\n\0]/.test(value);
  }

  async sendOtpEmail(params: {
    to: string;
    name?: string;
    otp: string;
    expiresInMinutes?: number;
  }): Promise<boolean> {
    const rawApiKey = process.env.RESEND_API_KEY;
    const apiKey = typeof rawApiKey === 'string' ? rawApiKey.trim() : '';
    if (!this.isValidHeaderToken(apiKey)) {
      this.logger.warn(
        'RESEND_API_KEY is missing or invalid; skipping outbound OTP email.',
      );
      return false;
    }

    const rawFrom = process.env.RESEND_FROM_EMAIL?.trim();
    const from =
      rawFrom && this.isValidHeaderToken(rawFrom)
        ? rawFrom
        : 'SmartMart <onboarding@resend.dev>';
    const ttlMinutes = params.expiresInMinutes ?? 5;
    const trimmedName = params.name?.trim();
    const greeting = trimmedName ? `Hi ${trimmedName},` : 'Hi,';

    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: [params.to],
          subject: 'Your SmartMart Verification Code',
          text: `${greeting}\n\nYour SmartMart email verification OTP is: ${params.otp}\nThis code will expire in ${ttlMinutes} minutes.\n\nIf you did not request this, you can ignore this email.`,
        }),
      });

      if (!response.ok) {
        const errorBody = await response.text();
        this.logger.error(
          `Resend email send failed (${response.status}): ${errorBody}`,
        );
        return false;
      }

      return true;
    } catch (error: unknown) {
      this.logger.error('Failed to send OTP email via Resend', error);
      return false;
    }
  }
}
