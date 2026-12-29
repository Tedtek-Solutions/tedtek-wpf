import type {
  EmailTemplate,
} from './verify-email.template';

export function passwordChangedTemplate(): EmailTemplate {
  const subject =
    'Your password has been changed | Tedtek Solutions';

  const text = [
    'Your password has been changed',
    '',
    'The password for your Tedtek Solutions account has been successfully changed.',
    '',
    'For your security, your existing sessions have been signed out.',
    '',
    'If you made this change, no further action is required.',
    '',
    'If you did not make this change, secure your email account and request another password reset immediately.',
    '',
    'Visit https://tedtek.com.ng/forgot-password',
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
  <title>Password changed</title>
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
                "
              >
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
                Your password has been changed
              </h1>

              <p style="
                margin:0 0 16px;
                font-size:16px;
                line-height:1.7;
                color:#475569;
              ">
                The password for your Tedtek
                Solutions account has been
                successfully changed.
              </p>

              <p style="
                margin:0 0 16px;
                font-size:16px;
                line-height:1.7;
                color:#475569;
              ">
                For your security, we've signed
                you out of your existing sessions.
              </p>

              <p style="
                margin:0 0 24px;
                font-size:16px;
                line-height:1.7;
                color:#475569;
              ">
                If you made this change, no
                further action is required.
              </p>

              <div style="
                padding:20px;
                background:#fffbeb;
                border:1px solid #fde68a;
                border-radius:8px;
              ">
                <p style="
                  margin:0 0 8px;
                  font-size:15px;
                  font-weight:600;
                  color:#92400e;
                ">
                  Didn't make this change?
                </p>

                <p style="
                  margin:0 0 16px;
                  font-size:14px;
                  line-height:1.7;
                  color:#78350f;
                ">
                  Secure your email account and
                  request another password reset
                  immediately.
                </p>

                <a
                  href="https://tedtek.com.ng/forgot-password"
                  style="
                    font-size:14px;
                    font-weight:600;
                    color:#2563eb;
                  "
                >
                  Reset your password
                </a>
              </div>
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