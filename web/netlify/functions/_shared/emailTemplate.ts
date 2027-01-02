/**
 * Paymigo — Dark Black, Orange & Red Fintech HTML Email Template for Group Invitations.
 * Inline table-based layout for compatibility across Gmail, Outlook, and Apple Mail.
 */

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface GroupInviteEmailParams {
  groupName: string;
  inviterName: string;
  recipientEmail: string;
  inviteUrl: string;
  expiresAtIso: string;
  groupCategory?: string;
}

export function renderGroupInviteEmail(params: GroupInviteEmailParams): {
  subject: string;
  html: string;
  text: string;
} {
  const safeGroup = escapeHtml(params.groupName);
  const safeInviter = escapeHtml(params.inviterName);
  const safeCategory = escapeHtml(params.groupCategory || 'Shared Expenses');
  const safeUrl = escapeHtml(params.inviteUrl);
  const expiryLabel = new Date(params.expiresAtIso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const subject = `${params.inviterName} invited you to join "${params.groupName}" on Paymigo`;

  const text = [
    'Hi there,',
    '',
    `${params.inviterName} invited you to join "${params.groupName}" on Paymigo.`,
    'Manage shared expenses, track balances and settle up easily.',
    '',
    `Accept your invitation: ${params.inviteUrl}`,
    '',
    `This invitation expires on ${expiryLabel}.`,
    '',
    '— Paymigo (Split smart. Pay together.)',
  ].join('\n');

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#0B0B0D;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#FFFFFF;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#0B0B0D;padding:40px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:520px;background-color:#171719;border:1px solid #303034;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="height:4px;background:linear-gradient(90deg,#FF7A00 0%,#F04438 100%);background-color:#FF7A00;line-height:4px;font-size:0;">&nbsp;</td>
            </tr>
            <tr>
              <td style="padding:32px 32px 8px 32px;" align="left">
                <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td style="width:36px;height:36px;background-color:#222225;border:1px solid #303034;border-radius:10px;text-align:center;vertical-align:middle;color:#FF7A00;font-size:18px;font-weight:800;">
                      P
                    </td>
                    <td style="padding-left:10px;font-size:22px;font-weight:800;letter-spacing:-0.4px;color:#FFFFFF;">
                      Pay<span style="color:#FF7A00;">migo</span>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:20px 32px 28px 32px;">
                <p style="margin:0 0 8px 0;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#FF7A00;">
                  Group Invitation
                </p>
                <h1 style="margin:0 0 14px 0;font-size:24px;font-weight:800;line-height:1.25;color:#FFFFFF;">
                  You're invited to join "${safeGroup}"
                </h1>
                <p style="margin:0 0 22px 0;font-size:15px;line-height:1.6;color:#A1A1AA;">
                  <strong style="color:#FFFFFF;">${safeInviter}</strong> invited you to split expenses, track balances, and settle up easily together on Paymigo.
                </p>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#222225;border:1px solid #303034;border-left:3px solid #FF7A00;border-radius:12px;margin-bottom:26px;">
                  <tr>
                    <td style="padding:14px 18px;">
                      <p style="margin:0;font-size:13px;font-weight:700;color:#FFFFFF;">${safeGroup}</p>
                      <p style="margin:4px 0 0 0;font-size:12px;color:#A1A1AA;">
                        ${safeCategory} &middot; Invited by ${safeInviter} &middot; Valid until ${escapeHtml(expiryLabel)}
                      </p>
                    </td>
                  </tr>
                </table>
                <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin-bottom:24px;">
                  <tr>
                    <td align="center" style="border-radius:10px;background-color:#FF7A00;">
                      <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:800;color:#0B0B0D;text-decoration:none;border-radius:10px;">
                        Accept Invitation
                      </a>
                    </td>
                  </tr>
                </table>
                <p style="margin:0 0 6px 0;font-size:12px;color:#A1A1AA;">
                  Or copy and paste this link into your browser:
                </p>
                <p style="margin:0;font-size:12px;line-height:1.5;word-break:break-all;">
                  <a href="${safeUrl}" style="color:#FF7A00;text-decoration:underline;">${safeUrl}</a>
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:20px 32px;background-color:#111113;border-top:1px solid #303034;">
                <p style="margin:0;font-size:12px;color:#A1A1AA;line-height:1.5;">
                  Split smart. Pay together. &middot; If you didn't expect this email, you can safely ignore it.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, html, text };
}
