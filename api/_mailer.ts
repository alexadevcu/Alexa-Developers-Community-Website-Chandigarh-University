import type { IncomingMessage, ServerResponse } from 'node:http';
import nodemailer from 'nodemailer';

export interface VercelRequest extends IncomingMessage {
  body?: unknown;
}

export interface VercelResponse extends ServerResponse {
  status: (code: number) => VercelResponse;
  json: (data: unknown) => VercelResponse;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isValidEmail(email: string): boolean {
  if (!email || /[\r\n]/.test(email) || email.length > 254) {
    return false;
  }
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function parseJsonBody<T>(rawBody: unknown): T | null {
  if (typeof rawBody === 'string') {
    try {
      return JSON.parse(rawBody) as T;
    } catch {
      return null;
    }
  }
  if (rawBody && typeof rawBody === 'object') {
    return rawBody as T;
  }
  return null;
}

export function getGmailConfig() {
  const gmailUser = process.env.GMAIL_USER?.trim() || '';
  const gmailAppPassword = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, '') || '';
  const senderName = (process.env.EMAIL_FROM_NAME || 'ADC Chandigarh University')
    .trim()
    .replace(/"/g, '');

  if (!gmailUser || !gmailAppPassword) {
    return null;
  }

  return { gmailUser, gmailAppPassword, senderName };
}

export async function sendClubEmail(params: {
  to: string;
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
}) {
  const config = getGmailConfig();
  if (!config) {
    throw new Error('GMAIL_USER or GMAIL_APP_PASSWORD is not configured');
  }

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: config.gmailUser,
      pass: config.gmailAppPassword,
    },
  });

  await transporter.sendMail({
    from: `"${config.senderName}" <${config.gmailUser}>`,
    to: params.to,
    replyTo: params.replyTo,
    subject: params.subject,
    text: params.text,
    html: params.html,
  });
}
