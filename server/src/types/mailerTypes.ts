export interface EmailConfig {
  to: string | string[];
  subject: string;
  text?: string;
  html?: string;
  user_name?: string;
  user_mobile?: string;
  user_email?: string;
  user_message?: string;
  
}
