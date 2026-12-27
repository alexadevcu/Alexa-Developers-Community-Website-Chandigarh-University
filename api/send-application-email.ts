import {
  escapeHtml,
  getGmailConfig,
  isValidEmail,
  parseJsonBody,
  sendClubEmail,
  type VercelRequest,
  type VercelResponse,
} from './_mailer.js';

interface PersonalEmailPayload {
  to?: string;
  recipientName?: string;
  subject?: string;
  message?: string;
}

async function verifySupabaseAdminSession(accessToken: string): Promise<boolean> {
  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const supabaseAnonKey = (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '').trim();

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Missing Supabase configuration on server');
  }

  const response = await fetch(`${supabaseUrl}/auth/v1/user`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      apikey: supabaseAnonKey,
    },
  });

  if (!response.ok) {
    return false;
  }

  const user = (await response.json()) as { id?: string };
  return Boolean(user?.id);
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!getGmailConfig()) {
    console.error('Personal email misconfigured: missing GMAIL_USER or GMAIL_APP_PASSWORD.');
    return res.status(500).json({ error: 'Email service is not configured on the server' });
  }

  const authHeader = req.headers.authorization;
  const accessToken =
    typeof authHeader === 'string' && authHeader.toLowerCase().startsWith('bearer ')
      ? authHeader.slice(7).trim()
      : '';

  if (!accessToken) {
    return res.status(401).json({ error: 'Unauthorized: missing admin session token' });
  }

  try {
    const isAuthorizedAdmin = await verifySupabaseAdminSession(accessToken);
    if (!isAuthorizedAdmin) {
      return res.status(401).json({ error: 'Unauthorized: invalid or expired admin session' });
    }
  } catch (error) {
    console.error('Supabase session verification error:', error);
    return res.status(500).json({ error: 'Server auth verification is not configured' });
  }

  const payload = parseJsonBody<PersonalEmailPayload>(req.body);
  if (!payload) {
    return res.status(400).json({ error: 'Invalid JSON payload' });
  }

  const to = (payload.to || '').trim();
  const recipientName = (payload.recipientName || '').trim();
  const subject = (payload.subject || '').replace(/[\r\n]+/g, ' ').trim();
  const message = (payload.message || '').replace(/\r\n/g, '\n').trim();

  if (!isValidEmail(to)) {
    return res.status(400).json({ error: 'Invalid recipient email address' });
  }
  if (!subject || subject.length > 200) {
    return res.status(400).json({ error: 'Subject must be between 1 and 200 characters' });
  }
  if (!message || message.length > 10000) {
    return res.status(400).json({ error: 'Message must be between 1 and 10,000 characters' });
  }

  const safeRecipient = recipientName ? escapeHtml(recipientName) : '';
  const safeSubject = escapeHtml(subject);
  const formattedHtmlMessage = escapeHtml(message)
    .split(/\n{2,}/)
    .map((paragraph) => `<p style="margin:0 0 14px;">${paragraph.replace(/\n/g, '<br />')}</p>`)
    .join('');

  const htmlBody = `
<!doctype html>
<html lang="en">
  <body style="margin:0;padding:0;background-color:#f4f7f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
            <tr>
              <td style="background:linear-gradient(135deg,#041c24 0%,#0b3b4c 100%);padding:24px 32px;color:#ffffff;">
                <p style="margin:0 0 6px;font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:#38bdf8;font-weight:700;">
                  Alexa Developers Community • CU
                </p>
                <h1 style="margin:0;font-size:20px;line-height:1.35;font-weight:700;color:#ffffff;">
                  ${safeSubject}
                </h1>
              </td>
            </tr>
            <tr>
              <td style="padding:28px 32px;font-size:15px;line-height:1.65;color:#334155;">
                ${safeRecipient ? `<p style="margin:0 0 14px;color:#0f172a;">Hi <strong>${safeRecipient}</strong>,</p>` : ''}
                ${formattedHtmlMessage}
                <p style="margin:24px 0 0;font-size:13px;color:#64748b;border-top:1px solid #e2e8f0;padding-top:16px;">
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

  const textBody = recipientName
    ? `Hi ${recipientName},\n\n${message}\n\nBest regards,\nAlexa Developers Community — Chandigarh University`
    : `${message}\n\nBest regards,\nAlexa Developers Community — Chandigarh University`;

  try {
    await sendClubEmail({
      to,
      subject,
      text: textBody,
      html: htmlBody,
    });

    return res.status(200).json({ sent: true, to });
  } catch (error) {
    console.error('Failed to send personal application email:', error);
    return res.status(500).json({ error: 'Failed to send email' });
  }
}
