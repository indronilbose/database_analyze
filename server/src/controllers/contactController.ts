import { Request, Response } from 'express';
import { sendEmail } from '../utils/mailer';
import { getContactFormEmailHtml } from '../utils/htmlTemplates/getContactFormEmailHtml';
interface FormData {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  company: string;
  subject: string;
  message: string;
}
export const sendContactEmail = async (req: Request, res: Response): Promise<void> => {
  try {
    const { firstName, lastName, email, phone, company, subject, message }: FormData = req.body;
 
    if (!firstName || !lastName || !email || !subject || !message) {
      res.status(400).json({ error: 'Bad Request: firstName, lastName, email, subject, and message are required' });
      return;
    }
 
    const fullName = `${firstName} ${lastName}`;
 
    const emailConfig = {
      to: ['info@assimilatetechnologies.com', 'dpawar@assimilatetechnologies.com'],
      subject: `New Contact Form Submission: ${subject}`,
      html: getContactFormEmailHtml(fullName, phone, email, message, company, subject),
    };
 
    const info = await sendEmail(emailConfig);
 
    res.status(200).json({ message: 'Email sent successfully', info });
  } catch (err) {
    console.error('Error sending contact email:', err);
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to send email' });
  }
};
 