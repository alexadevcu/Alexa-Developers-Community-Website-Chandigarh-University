import crypto from 'node:crypto';
import {
  escapeHtml,
  getGmailConfig,
  isValidEmail,
  parseJsonBody,
  sendClubEmail,
  type VercelRequest,
  type VercelResponse,
} from './_mailer.js';

const WHATSAPP_GROUP_URL = 'https://chat.whatsapp.com/LtMJs4W6NLHHsKrtXfAJLP';

interface CoreTeamApplicationRecord {
  id?: string;
  name?: string;
  uid?: string;
  phone?: string;
  email?: string;
  year?: string;
  degree?: string;
  team?: string;
}

interface SupabaseWebhookPayload {
  type?: string;
  table?: string;
  record?: CoreTeamApplicationRecord | null;
}

function timingSafeMatch(provided: string, expected: string): boolean {
  const providedBuf = Buffer.from(provided);
  const expectedBuf = Buffer.from(expected);
  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

function extractWebhookSecret(req: VercelRequest): string {
  const headerSecret = req.headers['x-webhook-secret'];
  if (typeof headerSecret === 'string' && headerSecret.trim()) {
    return headerSecret.trim();
  }

  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.toLowerCase().startsWith('bearer ')) {
    return authHeader.slice(7).trim();
  }

  return '';
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const expectedSecret = process.env.WEBHOOK_SECRET?.trim();
  if (!expectedSecret || !getGmailConfig()) {
    console.error('Email webhook misconfigured: missing WEBHOOK_SECRET, GMAIL_USER, or GMAIL_APP_PASSWORD.');
    return res.status(500).json({ error: 'Email service is not configured' });
  }

  const providedSecret = extractWebhookSecret(req);
  if (!providedSecret || !timingSafeMatch(providedSecret, expectedSecret)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const payload = parseJsonBody<SupabaseWebhookPayload>(req.body);
  if (!payload) {
    return res.status(400).json({ error: 'Invalid JSON payload' });
  }

  if (payload.type !== 'INSERT' || payload.table !== 'core_team_applications' || !payload.record) {
    return res.status(200).json({ skipped: true, reason: 'Not a core_team_applications INSERT event' });
  }

  const record = payload.record;
  const recipientEmail = (record.email || '').trim();
  if (!isValidEmail(recipientEmail)) {
    return res.status(400).json({ error: 'Invalid or missing applicant email' });
  }

  const applicantName = (record.name || 'Applicant').trim();
  const applicantUid = (record.uid || 'N/A').trim();
  const applicantTeams = (record.team || 'Core Team').trim();
  const applicantYear = (record.year || '').trim();
  const applicantDegree = (record.degree || '').trim();
  const academicLine = [applicantYear, applicantDegree].filter(Boolean).join(' • ') || 'Not specified';

  const safeName = escapeHtml(applicantName);
  const safeUid = escapeHtml(applicantUid);
  const safeTeams = escapeHtml(applicantTeams);
  const safeAcademic = escapeHtml(academicLine);

  const subject = 'Application Received — ADC Chandigarh University Core Team';

  const textBody = [
    `Hi ${applicantName},`,
    '',
    'Thank you for applying to join the Alexa Developers Community, Chandigarh University (ADC CU) Core Team!',
    'We have received your application and our core leads will review it shortly.',
    '',
    'Application Summary:',
    `- Name: ${applicantName}`,
    `- University UID: ${applicantUid}`,
    `- Academics: ${academicLine}`,
    `- Applied Team(s): ${applicantTeams}`,
    '',
    'What happens next?',
    '1. Our team reviews every application carefully.',
    '2. Shortlisted applicants will receive a call or WhatsApp message with interview details.',
    '',
    `If you haven't already, join our official recruitment WhatsApp group for updates:`,
    WHATSAPP_GROUP_URL,
    '',
    'Best regards,',
    'Alexa Developers Community — Chandigarh University',
  ].join('\n');

  const htmlBody = `
<!doctype html>
<html lang="en">
  <body style="margin:0;padding:0;background-color:#f4f7f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
            <tr>
              <td style="background:linear-gradient(135deg,#041c24 0%,#0b3b4c 100%);padding:28px 32px;color:#ffffff;">
                <p style="margin:0 0 6px;font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:#38bdf8;font-weight:700;">
                  Alexa Developers Community • CU
                </p>
                <h1 style="margin:0;font-size:22px;line-height:1.3;font-weight:700;color:#ffffff;">
                  Core Team Application Received
                </h1>
              </td>
            </tr>
            <tr>
              <td style="padding:28px 32px;font-size:15px;line-height:1.6;color:#334155;">
                <p style="margin:0 0 16px;">Hi <strong style="color:#0f172a;">${safeName}</strong>,</p>
                <p style="margin:0 0 20px;">
                  Thank you for applying to the <strong>ADC Chandigarh University Core Team</strong>! We have successfully recorded your application.
                </p>

                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;margin-bottom:22px;">
                  <tr>
                    <td style="padding:16px 20px;">
                      <p style="margin:0 0 10px;font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:#64748b;font-weight:700;">
                        Application Summary
                      </p>
                      <p style="margin:4px 0;font-size:14px;"><strong>UID:</strong> ${safeUid}</p>
                      <p style="margin:4px 0;font-size:14px;"><strong>Academics:</strong> ${safeAcademic}</p>
                      <p style="margin:4px 0;font-size:14px;"><strong>Team(s):</strong> ${safeTeams}</p>
                    </td>
                  </tr>
                </table>

                <p style="margin:0 0 8px;font-weight:700;color:#0f172a;">What happens next?</p>
                <p style="margin:0 0 20px;">
                  Our team reviews every submission one by one. If shortlisted, you will receive a phone call or WhatsApp message with your interview slot.
                </p>

                <p style="margin:0 0 18px;">
                  <a href="${WHATSAPP_GROUP_URL}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background-color:#16a34a;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:12px 22px;border-radius:999px;">
                    Join Recruitment WhatsApp Group
                  </a>
                </p>

                <p style="margin:24px 0 0;font-size:13px;color:#64748b;">
                  Best regards,<br />
                  <strong style="color:#0f172a;">Alexa Developers Community, Chandigarh University</strong>
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>
  `.trim();

  try {
    await sendClubEmail({
      to: recipientEmail,
      subject,
      text: textBody,
      html: htmlBody,
    });

    return res.status(200).json({ sent: true, to: recipientEmail });
  } catch (error) {
    console.error('Failed to send confirmation email:', error);
    return res.status(500).json({ error: 'Failed to send confirmation email' });
  }
}
