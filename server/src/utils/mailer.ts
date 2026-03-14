import nodemailer, { Transporter, SendMailOptions } from 'nodemailer';
import { EmailConfig } from "../types/mailerTypes";

export const sendEmail = async ({ to, subject, text, html }: EmailConfig): Promise<nodemailer.SentMessageInfo> => {
  try {
    const transporter: Transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST as string,
      port: Number(process.env.SMTP_PORT),
      secure: process.env.SMTP_PORT === '465',
      auth: {
        user: process.env.SMTP_USERNAME as string,
        pass: process.env.SMTP_PASSWORD as string,
      },
    });

    const mailOptions: SendMailOptions = {
      // from: '"Inngest TMS" <no-reply@inngest.com>',
      from: '<no-reply@assimilatetechnologies.com>',
      to,
      subject,
      text,
      html,
    };

    const info = await transporter.sendMail(mailOptions);
    return info;
  } catch (error: any) {
    console.error(" Error sending email:", error.message);
    throw error;
  }
};