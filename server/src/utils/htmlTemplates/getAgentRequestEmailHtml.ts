export const getAgentRequestEmailHtml = (
  name: string,
  companyName: string,
  agentInformation: string,
  userId?: number
): string => {
  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Geneilytics New Agent Request</title>
        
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
                    font-size: 16px !important;
                    margin-bottom: 20px !important;
                }
                
                .alert-badge {
                    padding: 12px !important;
                    margin-bottom: 20px !important;
                }
                
                .alert-badge p {
                    font-size: 13px !important;
                }
                
                .info-table {
                    padding: 15px !important;
                    margin-bottom: 20px !important;
                }
                
                .info-table td {
                    display: block !important;
                    width: 100% !important;
                    padding: 5px 0 !important;
                    border-bottom: none !important;
                }
                
                .info-table tr {
                    display: block !important;
                    margin-bottom: 12px !important;
                    border-bottom: 1px solid #e5e5e5 !important;
                    padding-bottom: 8px !important;
                }
                
                .info-table tr:last-child {
                    border-bottom: none !important;
                }
                
                .footer {
                    padding: 15px 20px !important;
                    font-size: 11px !important;
                }
                
                .logo-image {
                    height: 60px !important;
                    margin-top: 10px !important;
                }
                
                .timestamp p {
                    font-size: 11px !important;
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
                
                .info-table {
                    padding: 12px !important;
                }
            }
        </style>
    </head>
    <body style="margin:0; padding:0; background:#f5f5f5; font-family:Arial, sans-serif;">
      <div class="email-container" style="max-width:600px;margin:20px auto;background:#fff;border-radius:8px;overflow:hidden;box-shadow:0 2px 10px rgba(0,0,0,0.1);">
        
        <div class="header" style="background:#fff;padding:20px 40px;border-bottom:1px solid #e5e5e5;">
          <h1 style="margin:0;font-size:18px;font-weight:600;color:#333;">
            Geneilytics New Agent Request
          </h1>
        </div>

        <div class="main-content" style="padding:40px;">
          <div class="alert-badge" style="background:#e3f2fd;border-left:4px solid #4285f4;padding:15px;margin-bottom:30px;border-radius:4px;">
            <p style="margin:0;font-size:14px;color:#1565c0;font-weight:500;">
             A new agent request has been submitted
            </p>
          </div>

          <h2 style="margin:0 0 25px;font-size:18px;font-weight:500;color:#333;">
            Request Details
          </h2>

          <div class="info-table" style="background:#f8f9fa;border-radius:6px;padding:20px;margin-bottom:25px;">
            <table style="width:100%;border-collapse:collapse;">
              <tr>
                <td style="padding:8px 0;border-bottom:1px solid #e5e5e5;width:35%;">
                  <strong style="font-size:14px;color:#555;">User ID:</strong>
                </td>
                <td style="padding:8px 0;border-bottom:1px solid #e5e5e5;font-size:14px;color:#333;">
                  ${userId || "N/A"}
                </td>
              </tr>
              <tr>
                <td style="padding:8px 0;border-bottom:1px solid #e5e5e5;">
                  <strong style="font-size:14px;color:#555;">Name:</strong>
                </td>
                <td style="padding:8px 0;border-bottom:1px solid #e5e5e5;font-size:14px;color:#333;">
                  ${name}
                </td>
              </tr>
              <tr>
                <td style="padding:8px 0;border-bottom:1px solid #e5e5e5;">
                  <strong style="font-size:14px;color:#555;">Company:</strong>
                </td>
                <td style="padding:8px 0;border-bottom:1px solid #e5e5e5;font-size:14px;color:#333;">
                  ${companyName}
                </td>
              </tr>
              <tr>
                <td style="padding:8px 0;vertical-align:top;">
                  <strong style="font-size:14px;color:#555;">Agent Info:</strong>
                </td>
                <td style="padding:8px 0;font-size:14px;color:#333;">
                  ${agentInformation}
                </td>
              </tr>
            </table>
          </div>

          <div class="timestamp" style="text-align:center;margin:25px 0;">
            <p style="margin:0;font-size:12px;color:#999;">
              Submitted on: <strong>${new Date().toLocaleString()}</strong>
            </p>
          </div>

          <div style="margin-top:40px;text-align:center;">
            <p style="margin:0;font-size:14px;color:#666;">
              CallOps Admin Team
            </p>
          </div>
        
          <!-- Footer Message -->
          <div style="margin-top: 40px; text-align: center;">
              <p style="margin: 0; font-size: 14px; color: #666666;">
                  CallOps Admin Team
              </p>
              <p style="margin: 5px 0 0 0; font-size: 14px; color: #666666;">
                  IT solution powered by 
                  <a href="https://app.callops.io/auth" 
                     style="color: #4285f4; text-decoration: none;">
                      CallOps
                  </a>
              </p>
          </div>

          <!-- Logo Image -->
          <div style="text-align: center; margin-top: 15px;">
              <img src="https://app.callops.io/assets/callopslogo-CMNbfKsH.png" 
                   alt="CallOps" 
                   class="logo-image"
                   style="height: 80px; width: auto; vertical-align: middle; max-width: 100%;">
          </div>
        </div>
        
        <!-- Email Footer -->
        <div class="footer" style="background-color: #f8f9fa; padding: 20px 40px; font-size: 12px; color: #999999; text-align: center;">
            <p style="margin: 0;">
                This email was automatically generated from an agent request. 
                Please review and respond accordingly.
            </p>
            <p style="margin: 10px 0 0 0;">
                © ${new Date().getFullYear()} CallOps. All rights reserved.
            </p>
        </div>
        
      </div>
    </body>
    </html>
  `;
};