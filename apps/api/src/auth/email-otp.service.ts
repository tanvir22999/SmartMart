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
        const responseBody = await response.text().catch(() => '');
        this.logger.error(
          `Resend email send failed (HTTP ${response.status}): ${responseBody}`,
        );
        return false;
      }

      return true;
    } catch (error: unknown) {
      this.logger.error('Failed to send OTP email via Resend', error);
      return false;
    }
  }

  /** Sends a plain-text message; returns false instead of throwing when delivery is not possible. */
  private async deliver(to: string, subject: string, text: string): Promise<boolean> {
    const apiKey = process.env.RESEND_API_KEY?.trim() ?? '';
    if (!this.isValidHeaderToken(apiKey)) {
      this.logger.warn('RESEND_API_KEY is missing or invalid; skipping outbound email.');
      return false;
    }
    const rawFrom = process.env.RESEND_FROM_EMAIL?.trim();
    const from =
      rawFrom && this.isValidHeaderToken(rawFrom)
        ? rawFrom
        : 'SmartMart <onboarding@resend.dev>';
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ from, to: [to], subject, text }),
      });
      if (!response.ok) {
        const responseBody = await response.text().catch(() => '');
        this.logger.error(
          `Resend email send failed (HTTP ${response.status}): ${responseBody}`,
        );
        return false;
      }
      return true;
    } catch (error: unknown) {
      this.logger.error('Failed to send email via Resend', error);
      return false;
    }
  }


  /** Notifies an account owner after an administrator changes account access. */
  sendAccountStatusNotice(params: {
    to: string;
    name?: string;
    status: 'ACTIVE' | 'SUSPENDED';
    reason: string;
  }): Promise<boolean> {
    const greeting = params.name?.trim() ? `Hi ${params.name.trim()},` : 'Hi,';
    const statusText = params.status === 'SUSPENDED' ? 'suspended' : 'reactivated';
    return this.deliver(
      params.to,
      `Your SmartMart account was ${statusText}`,
      `${greeting}\n\nYour SmartMart account has been ${statusText} by an administrator.\nReason: ${params.reason}\n\nIf you believe this action was made in error, please contact SmartMart support.`,
    );
  }

  /** FR-CUS-003: single-use password reset code. */
  sendPasswordResetEmail(params: {
    to: string;
    name?: string;
    otp: string;
    expiresInMinutes: number;
  }): Promise<boolean> {
    const greeting = params.name?.trim() ? `Hi ${params.name.trim()},` : 'Hi,';
    return this.deliver(
      params.to,
      'Reset your SmartMart password',
      `${greeting}\n\nYour SmartMart password reset code is: ${params.otp}\nIt expires in ${params.expiresInMinutes} minutes and can be used once.\n\nIf you did not ask for this, ignore this email; your password has not changed.`,
    );
  }

  /** FR-CUS-003: security notification after every password change or reset. */
  sendPasswordChangedNotice(params: {
    to: string;
    name?: string;
    how: 'changed' | 'reset';
  }): Promise<boolean> {
    const greeting = params.name?.trim() ? `Hi ${params.name.trim()},` : 'Hi,';
    return this.deliver(
      params.to,
      'Your SmartMart password was changed',
      `${greeting}\n\nYour SmartMart password was ${params.how} and every other signed-in device was signed out.\n\nIf this was not you, reset your password immediately and contact support.`,
    );
  }
}
