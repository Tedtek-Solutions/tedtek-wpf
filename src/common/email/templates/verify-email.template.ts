export interface VerifyEmailTemplateInput {
  verificationUrl: string;
}

export interface EmailTemplate {
  subject: string;
  html: string;
  text: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function verifyEmailTemplate({
  verificationUrl,
}: VerifyEmailTemplateInput): EmailTemplate {
  const safeUrl = escapeHtml(verificationUrl);

  const subject =
    'Verify your email address | Tedtek Solutions';

  const text = [
    'Welcome to Tedtek Solutions!',
    '',
    'Please verify your email address to publish your website.',
    '',
    verificationUrl,
    '',
    'This link expires in 30 minutes.',
    '',
    'If you did not request this email, you can safely ignore it.',
    '',
    'Tedtek Solutions',
    'https://tedtek.com.ng',
  ].join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta
    name="viewport"
    content="width=device-width, initial-scale=1.0"
  >
  <title>Verify your email address</title>
</head>

<body style="
  margin:0;
  padding:0;
  background:#f1f5f9;
  font-family:Arial,Helvetica,sans-serif;
  color:#0f172a;
">
  <table
    role="presentation"
    width="100%"
    cellspacing="0"
    cellpadding="0"
    style="background:#f1f5f9;"
  >
    <tr>
      <td align="center" style="padding:32px 16px;">
        <table
          role="presentation"
          width="100%"
          cellspacing="0"
          cellpadding="0"
          style="
            max-width:560px;
            background:#ffffff;
            border-radius:16px;
            overflow:hidden;
          "
        >
          <tr>
            <td style="
              background:#0b1120;
              padding:28px 32px;
            ">
              <span style="
                color:#ffffff;
                font-size:24px;
                font-weight:700;
              ">
                <img
                  src="https://tedtek.com.ng/brand/dark.png"
                  alt="Tedtek Solutions"
                  width="160"
                  style="
                    display:block;
                    width:160px;
                    max-width:100%;
                    height:auto;
                    border:0;
                    outline:none;
                  "
                >
              </span>
            </td>
          </tr>

          <tr>
            <td style="padding:36px 32px;">
              <h1 style="
                margin:0 0 20px;
                font-size:26px;
                line-height:1.3;
                color:#0f172a;
              ">
                Verify your email address
              </h1>

              <p style="
                margin:0 0 16px;
                font-size:16px;
                line-height:1.7;
                color:#475569;
              ">
                Welcome to Tedtek Solutions!
              </p>

              <p style="
                margin:0 0 28px;
                font-size:16px;
                line-height:1.7;
                color:#475569;
              ">
                You're one step closer to getting your
                business online. Verify your email address
                to publish your website.
              </p>

              <a
                href="${safeUrl}"
                style="
                  display:inline-block;
                  background:#2563eb;
                  color:#ffffff;
                  padding:15px 24px;
                  border-radius:8px;
                  font-size:16px;
                  font-weight:600;
                  text-decoration:none;
                "
              >
                Verify email address
              </a>

              <p style="
                margin:28px 0 16px;
                font-size:14px;
                line-height:1.6;
                color:#475569;
              ">
                This verification link expires in
                <strong>30 minutes</strong>.
              </p>

              <p style="
                margin:0 0 8px;
                font-size:13px;
                line-height:1.6;
                color:#64748b;
              ">
                If the button doesn't work, copy and
                paste this link into your browser:
              </p>

              <a
                href="${safeUrl}"
                style="
                  font-size:12px;
                  color:#2563eb;
                  word-break:break-all;
                "
              >
                ${safeUrl}
              </a>

              <p style="
                margin:28px 0 0;
                font-size:13px;
                line-height:1.6;
                color:#64748b;
              ">
                If you didn't request this email,
                you can safely ignore it.
              </p>
            </td>
          </tr>

          <tr>
            <td style="
              background:#f8fafc;
              padding:24px 32px;
              border-top:1px solid #e2e8f0;
              text-align:center;
            ">
              <p style="
                margin:0 0 8px;
                font-size:13px;
                color:#64748b;
              ">
                &copy; ${new Date().getFullYear()}
                Tedtek Solutions
              </p>

              <a
                href="https://tedtek.com.ng"
                style="
                  font-size:13px;
                  color:#2563eb;
                  text-decoration:none;
                "
              >
                tedtek.com.ng
              </a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return {
    subject,
    html,
    text,
  };
}