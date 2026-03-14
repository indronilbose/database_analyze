export const getContactFormEmailHtml = (
  fullName?: string,
  phone?: string,
  email?: string,
  message?: string,
  company?: string,
  subject?: string
) => {
  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Geneilytics New Contact Form Submission</title>
      
      <style>
        /* Mobile styles only */
        @media screen and (max-width: 600px) {
          .email-container {
            margin: 10px !important;
            border-radius: 4px !important;
          }
          
          .header {
            padding: 15px 20px !important;
          }
          
          .header h1 {
            font-size: 16px !important;
          }
          
          .main-content {
            padding: 20px !important;
          }
          
          .main-content h2 {
            font-size: 18px !important;
            margin-bottom: 20px !important;
          }
          
          .main-content p {
            font-size: 14px !important;
            line-height: 1.5 !important;
            margin-bottom: 12px !important;
          }
          
          .footer {
            padding: 15px 20px !important;
            font-size: 11px !important;
          }
          
          .logo-image {
            height: 60px !important;
            margin-top: 15px !important;
          }
        }
        
        @media screen and (max-width: 480px) {
          .email-container {
            margin: 5px !important;
          }
          
          .main-content {
            padding: 15px !important;
          }
          
          .header {
            padding: 12px 15px !important;
          }
          
          .footer {
            padding: 12px 15px !important;
          }
        }
      </style>
    </head>
    <body style="margin: 0; padding: 0; background-color: #f5f5f5; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;">
      
      <!-- Email Container -->
      <div class="email-container" style="max-width: 600px; margin: 20px auto; background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);">
        
        <!-- Header -->
        <div class="header" style="background-color: #ffffff; padding: 20px 40px; border-bottom: 1px solid #e5e5e5;">
          <h1 style="margin: 0; font-size: 18px; font-weight: 600; color: #333333;">
            Geneilytics New Contact Form Submission
          </h1>
        </div>
        
        <!-- Main Content -->
        <div class="main-content" style="padding: 40px; background-color: #ffffff;">
          
          <h2 style="margin: 0 0 30px 0; font-size: 20px; font-weight: 400; color: #333333;">
            New Contact Form Submission
          </h2>
          
          <p style="margin: 0 0 10px 0; font-size: 14px; color: #666666;">
            <strong>Name:</strong> ${fullName || 'Not provided'}
          </p>
          <p style="margin: 0 0 10px 0; font-size: 14px; color: #666666;">
            <strong>Email:</strong> ${email || 'Not provided'}
          </p>
          <p style="margin: 0 0 10px 0; font-size: 14px; color: #666666;">
            <strong>Phone:</strong> ${phone || 'Not provided'}
          </p>
          <p style="margin: 0 0 10px 0; font-size: 14px; color: #666666;">
            <strong>Company:</strong> ${company || 'Not provided'}
          </p>
          <p style="margin: 0 0 10px 0; font-size: 14px; color: #666666;">
            <strong>Subject:</strong> ${subject || 'Not provided'}
          </p>
          <p style="margin: 0; font-size: 14px; color: #666666; white-space: pre-line;">
            <strong>Message:</strong> ${message || 'Not provided'}
          </p>

          <!-- Logo -->
          <img src="https://app-geneilytics.assimilate.co.in/cxo_nexus_logo.png"
               alt="Geneilytics" 
               class="logo-image"
               style="height: 80px; width: auto; vertical-align: middle; margin-top: 25px; max-width: 100%;">
        </div>
        
        <!-- Email Footer -->
        <div class="footer" style="background-color: #f8f9fa; padding: 20px 40px; font-size: 12px; color: #999999; text-align: center;">
          <p style="margin: 0;">
            This email was sent automatically when someone submitted your contact form.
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