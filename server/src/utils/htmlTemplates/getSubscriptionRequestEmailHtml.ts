export const getSubscriptionRequestEmailHtml = (
    name: string,
    email: string,
    organization: string,
    minutesRequested: number,
    message: string,
    userId?: number
): string => {
    return `
        <!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Geneilytics Subscription Upgrade Request</title>
            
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
                    
                    .cta-button {
                        display: block !important;
                        width: 100% !important;
                        padding: 14px 20px !important;
                        font-size: 16px !important;
                        margin: 20px 0 !important;
                        text-align: center !important;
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
        <body style="margin: 0; padding: 0; background-color: #f5f5f5; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;">
            
            <!-- Email Container -->
            <div class="email-container" style="max-width: 600px; margin: 20px auto; background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);">
                
                <!-- Header -->
                <div class="header" style="background-color: #ffffff; padding: 20px 40px; border-bottom: 1px solid #e5e5e5;">
                    <h1 style="margin: 0; font-size: 18px; font-weight: 600; color: #333333;">
                        Geneilytics New Subscription Upgrade Request
                    </h1>
                </div>
                
                <!-- Main Content -->
                <div class="main-content" style="padding: 40px; background-color: #ffffff;">
                    
                    <!-- Alert Badge -->
                    <div class="alert-badge" style="background-color: #e3f2fd; border-left: 4px solid #4285f4; padding: 15px; margin-bottom: 30px; border-radius: 4px;">
                        <p style="margin: 0; font-size: 14px; color: #1565c0; font-weight: 500;">
                            New subscription upgrade request received
                        </p>
                    </div>
                    
                    <!-- Request Details -->
                    <h2 style="margin: 0 0 25px 0; font-size: 18px; font-weight: 500; color: #333333;">
                        Request Details
                    </h2>
                    
                    <!-- User Information Table -->
                    <div class="info-table" style="background-color: #f8f9fa; border-radius: 6px; padding: 20px; margin-bottom: 25px;">
                        <table style="width: 100%; border-collapse: collapse;">
                            <tr>
                                <td style="padding: 8px 0; border-bottom: 1px solid #e5e5e5; width: 35%;">
                                    <strong style="font-size: 14px; color: #555555;">User ID:</strong>
                                </td>
                                <td style="padding: 8px 0; border-bottom: 1px solid #e5e5e5; font-size: 14px; color: #333333;">
                                    ${userId || 'N/A'}
                                </td>
                            </tr>
                            <tr>
                                <td style="padding: 8px 0; border-bottom: 1px solid #e5e5e5;">
                                    <strong style="font-size: 14px; color: #555555;">Name:</strong>
                                </td>
                                <td style="padding: 8px 0; border-bottom: 1px solid #e5e5e5; font-size: 14px; color: #333333;">
                                    ${name}
                                </td>
                            </tr>
                            <tr>
                                <td style="padding: 8px 0; border-bottom: 1px solid #e5e5e5;">
                                    <strong style="font-size: 14px; color: #555555;">Email:</strong>
                                </td>
                                <td style="padding: 8px 0; border-bottom: 1px solid #e5e5e5; font-size: 14px; color: #333333;">
                                    <a href="mailto:${email}" style="color: #4285f4; text-decoration: none;">
                                        ${email}
                                    </a>
                                </td>
                            </tr>
                            <tr>
                                <td style="padding: 8px 0; border-bottom: 1px solid #e5e5e5;">
                                    <strong style="font-size: 14px; color: #555555;">Organization:</strong>
                                </td>
                                <td style="padding: 8px 0; border-bottom: 1px solid #e5e5e5; font-size: 14px; color: #333333;">
                                    ${organization || 'N/A'}
                                </td>
                            </tr>
                            <tr>
                                <td style="padding: 8px 0; border-bottom: 1px solid #e5e5e5;">
                                    <strong style="font-size: 14px; color: #555555;">Minutes Requested:</strong>
                                </td>
                                <td style="padding: 8px 0; border-bottom: 1px solid #e5e5e5; font-size: 14px; color: #333333;">
                                    <span style="background-color: #4285f4; color: white; padding: 4px 8px; border-radius: 12px; font-size: 12px; font-weight: 500;">
                                        ${minutesRequested} minutes
                                    </span>
                                </td>
                            </tr>
                            <tr>
                                <td style="padding: 8px 0; vertical-align: top;">
                                    <strong style="font-size: 14px; color: #555555;">Message:</strong>
                                </td>
                                <td style="padding: 8px 0; font-size: 14px; color: #333333;">
                                    ${message || 'No additional message provided'}
                                </td>
                            </tr>
                        </table>
                    </div>
                    
                    <!-- Timestamp -->
                    <div class="timestamp" style="text-align: center; margin: 25px 0;">
                        <p style="margin: 0; font-size: 12px; color: #999999;">
                            Request submitted on: <strong>${new Date().toLocaleString()}</strong>
                        </p>
                    </div>
                    
                    <!-- Action Buttons -->
                    <div style="text-align: center; margin: 30px 0;">
                        <a href="mailto:${email}" 
                           class="cta-button"
                           style="display: inline-block; background-color: #4285f4; color: #ffffff; 
                                  padding: 12px 25px; text-decoration: none; border-radius: 4px; 
                                  font-size: 14px; font-weight: 500; margin-right: 10px;">
                            Reply to User
                        </a>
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
                        This email was automatically generated from a subscription upgrade request. 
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