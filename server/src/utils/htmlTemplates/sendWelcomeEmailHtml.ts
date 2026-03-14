export const getWelcomeEmailHtml = (firstName: string, activationToken: string, frontendUrl: string) => {
  const activationLink = `${activationToken}`;

  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <meta http-equiv="X-UA-Compatible" content="IE=edge">
      <title>Geneilytics New User Account</title>
      
      <style>
        /* Mobile styles only */
        @media screen and (max-width: 600px) {
          .email-container { margin: 10px !important; border-radius: 4px !important; }
          .header { padding: 15px 20px !important; }
          .main-content { padding: 20px !important; }
          .cta-button { width: 100% !important; padding: 14px 20px !important; font-size: 16px !important; }
          .footer { padding: 15px 20px !important; font-size: 11px !important; }
          .logo-image { height: 50px !important; margin-top: 10px !important; }
        }
      </style>
    </head>
    <body>
      
      <!-- Email Container -->
      <div style="max-width: 600px; margin: 20px auto; background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);">
        
        <!-- Header -->
        <div style="background-color: #ffffff; padding: 20px 40px; border-bottom: 1px solid #e5e5e5;">
          <h1 style="margin: 0; font-size: 18px; font-weight: 600; color: #333333;">
            Geneilytics | New User Account
          </h1>
        </div>
        
        <!-- Main Content -->
        <div style="padding: 40px; background-color: #ffffff;">
          
          <!-- Greeting -->
          <h2 style="margin: 0 0 30px 0; font-size: 20px; font-weight: 400; color: #333333;">
            Hi ${firstName},
          </h2>
          
          <!-- Welcome Message -->
          <div style="margin-bottom: 30px; line-height: 1.6;">
            <p style="margin: 0 0 15px 0; font-size: 14px; color: #666666;">
              It is our great pleasure to have you as part of our growing members.
            </p>
            <p style="margin: 0 0 15px 0; font-size: 14px; color: #666666;">
              A hearty welcome to you!
            </p>
            <p style="margin: 0; font-size: 14px; color: #666666;">
              Congratulations and we look forward to a successful journey with you.
            </p>
          </div>
          
          <!-- Instructions -->
          <p style="margin: 0 0 30px 0; font-size: 14px; color: #666666;">
            Please complete your registration by clicking the button below.
          </p>
          
          <!-- CTA Button -->
          <div style="text-align: center; margin: 30px 0;">
            <a href="${activationLink}" 
               style="display: inline-block; background-color: #4285f4; color: #ffffff; 
                      padding: 12px 25px; text-decoration: none; border-radius: 4px; 
                      font-size: 14px; font-weight: 500; border: none; cursor: pointer;">
              Log in to your account
            </a>
          </div>
          
          <!-- Footer Message -->
          <div style="margin-top: 40px;">
            <p style="margin: 0 0 5px 0; font-size: 14px; color: #666666;">
              Welcome aboard,
            </p>
            <p style="margin: 0 0 10px 0; font-size: 14px; color: #666666;">
              The Geneilytics Team
            </p>
            
            <!-- Logo below the team name -->
            <img src="https://app-geneilytics.assimilate.co.in/cxo_nexus_logo.png" 
                 alt="Geneilytics" 
                 style="height: 65px; width: auto; vertical-align: middle; margin-top: 8px; display: block;">
          </div>
        </div>
        
        <!-- Email Footer -->
        <div style="background-color: #f8f9fa; padding: 20px 40px; font-size: 12px; color: #999999; text-align: center;">
          <p style="margin: 0;">
            This email was sent because you signed up for a Geneilytics account. 
            If you didn't request this, please ignore this email.
          </p>
          <p style="margin: 10px 0 0 0;">
            © ${new Date().getFullYear()} Geneilytics. All rights reserved.
          </p>
        </div>
        
      </div>
      
    </body>
    </html>
  `;
};