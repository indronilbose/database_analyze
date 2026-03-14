export const getInvitationEmailHtml = (loginLink: string, email: string, password: string, role: string, acceptLink?: string) => {
  return `
    <!DOCTYPE html>
    <html>
    <head>
        <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; color: white; border-radius: 10px 10px 0 0; }
            .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
            .credentials { background: white; padding: 20px; border-radius: 8px; border-left: 4px solid #667eea; margin: 20px 0; }
            .button { display: inline-block; padding: 12px 30px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; text-decoration: none; border-radius: 5px; font-weight: bold; }
            .footer { text-align: center; margin-top: 20px; color: #666; font-size: 12px; }
            .warning { background: #fff3cd; border: 1px solid #ffeaa7; padding: 15px; border-radius: 5px; margin: 15px 0; }
        </style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <h1>Welcome to Geneilytics!</h1>
            </div>
            <div class="content">
                <h2>You've Been Invited</h2>
                <p>You've been invited to join Geneilytics as a <strong>${role}</strong>.</p>
                <p>Geneilytics helps you automate your voice outreach and scale your business conversations.</p>

                <div class="credentials">
                    <h3>Your Login Credentials:</h3>
                    <p><strong>Email:</strong> ${email}</p>
                    <p><strong>Password:</strong> ${password}</p>
                </div>

                <div class="warning">
                    <strong>Important:</strong> For security reasons, please change your password after first login.
                </div>
                
                ${acceptLink ? `
                    <div style="text-align: center; margin: 30px 0;">
                      <a href="${acceptLink}" 
                         style="display: inline-block; padding: 12px 30px; background-color: #667eea; color: white; text-decoration: none; border-radius: 5px; font-weight: bold; font-family: Arial, sans-serif; line-height: 1.2;">
                        Accept Invitation
                      </a>
                    </div>
                    ` : `
                    <div style="text-align: center; margin: 30px 0;">
                      <a href="${loginLink}" 
                         style="display: inline-block; padding: 12px 30px; background-color: #667eea; color: white; text-decoration: none; border-radius: 5px; font-weight: bold; font-family: Arial, sans-serif; line-height: 1.2;">
                        Login to Geneilytics
                      </a>
                    </div>
                    `}
                
                <p>If the button doesn't work, copy and paste this link into your browser:</p>
                <p style="word-break: break-all; color: #667eea;">${acceptLink || loginLink}</p>
            </div>
            <div class="footer">
                <p>&copy; ${new Date().getFullYear()} Geneilytics. All rights reserved.</p>
            </div>
        </div>
    </body>
    </html>
  `;
};