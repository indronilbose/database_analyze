export const getPasswordResetEmailHtml = (resetUrl: string, frontendUrl: string): string => {
  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <meta name="x-apple-disable-message-reformatting">
      <meta http-equiv="X-UA-Compatible" content="IE=edge">
      <title>Geneilytics Password Reset</title>
      <style type="text/css">
        @media screen and (max-width: 600px) {
          .email-container { margin: 10px auto !important; width: 95% !important; }
          .logo-image { height: 45px !important; }
        }
      </style>
    </head>
    <body style="margin:0;padding:0;background-color:#f5f5f5;font-family:Arial, sans-serif;">
 
      <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center"
             class="email-container"
             style="max-width:600px;margin:20px auto;background:#ffffff;border-radius:8px;overflow:hidden;box-shadow:0 2px 10px rgba(0,0,0,0.1);">
       
        <!-- Header -->
        <tr>
          <td style="background:#ffffff;padding:20px 40px;border-bottom:1px solid #e5e5e5;">
            <h1 style="margin:0;font-size:18px;font-weight:600;color:#00437A;">
              Geneilytics Password Reset
            </h1>
          </td>
        </tr>
 
        <!-- Main Content -->
        <tr>
          <td style="padding:40px;background:#ffffff;color:#333;">
            <h2 style="margin:0 0 20px 0;font-weight:400;font-size:18px;">Hello,</h2>
 
            <p style="margin:0 0 15px 0;font-size:14px;line-height:1.6;">
              We received a request to reset your password for your <strong>Geneilytics</strong> account.
            </p>
            <p style="margin:0 0 30px 0;font-size:14px;line-height:1.6;">
              Click the button below to set a new password:
            </p>
 
            <div style="text-align:center;margin:30px 0;">
              <a href="${resetUrl}"
                 style="background:#00437A;color:#fff;text-decoration:none;padding:12px 25px;border-radius:4px;font-size:14px;font-weight:500;display:inline-block;">
                Reset Your Password
              </a>
            </div>
 
            <p style="font-size:12px;color:#666;text-align:center;margin:20px 0;">
              If the button doesn't work, copy and paste this link into your browser:<br>
              <a href="${resetUrl}" style="color:#00437A;text-decoration:none;">${resetUrl}</a>
            </p>
 
            <p style="font-size:14px;color:#666;margin-top:30px;">
              This link will expire in 1 hour for your security.<br>
              If you didn’t request this, please ignore this email.
            </p>
 
            <!-- Signature -->
            <div style="margin-top:40px;">
              <p style="font-size:14px;color:#666;margin:0;">Thank you,</p>
              <p style="font-size:14px;color:#00437A;font-weight:600;margin:0 0 8px 0;">The Geneilytics Team</p>
 
              <!-- Logo below the team name, smaller and aligned left -->
              <img src="https://app-geneilytics.assimilate.co.in/cxo_nexus_logo.png"
                   alt="Geneilytics"
                   class="logo-image"
                   style="height:55px;width:auto;max-width:100%;display:block;margin-top:8px;">
            </div>
          </td>
        </tr>
 
        <!-- Footer -->
        <tr>
          <td style="background:#f8f9fa;padding:20px 40px;text-align:center;">
            <p style="margin:0;font-size:12px;color:#999;">
              This email was sent because you requested a password reset for your Geneilytics account.<br>
              If you didn’t request this, please ignore this email.
            </p>
            <p style="margin:10px 0 0;font-size:12px;color:#999;">
              © ${new Date().getFullYear()} Geneilytics. All rights reserved.
            </p>
          </td>
        </tr>
 
      </table>
    </body>
    </html>
  `;
};
