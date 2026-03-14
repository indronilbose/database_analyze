import { RequestHandler, Request, Response } from 'express';
import { sendEmail } from '../utils/mailer';
import { EmailConfig } from '../types/mailerTypes';
import { getSubscriptionRequestEmailHtml } from '../utils/htmlTemplates/getSubscriptionRequestEmailHtml';

interface AuthenticatedRequest extends Request {
    user: {
        id: string;
        multiTenantDB: any;
    };
}

export const sendSubscriptionRequest = async (req: any, res: Response): Promise<void> => {
    try {
        const { id: userId, multiTenantDB } = req.user;
        const { CallingAiAgents } = multiTenantDB;

        const { name, email, organization, minutesRequested, message }: {
            name: string;
            email: string;
            organization: string;
            minutesRequested: number;
            message: string;
        } = req.body;


        if (!name || !email || !minutesRequested) {
            res.status(400).json({ error: 'Bad Request: name, email, and minutesRequested are required' });
            return;
        }

        const emailConfig: EmailConfig = {
            to: ['devendrap575@gmail.com', 'info@callops.com', 'navnathtaskar97@gmail.com'],
            subject: 'New Subscription Upgrade Request',
            html: getSubscriptionRequestEmailHtml(name, email, organization, minutesRequested, message, userId),
        };

        const info = await sendEmail(emailConfig);

        res.status(200).json({
            message: 'Subscription request sent successfully',
            info,
            userId
        });
    } catch (err) {
        console.error('Error sending subscription request email:', err);
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to send subscription request' });
    }
};
