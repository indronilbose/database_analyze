import express from 'express';
import { sendSubscriptionRequest } from '../controllers/subscriptionController';

const router = express.Router();
router.post('/send-sub-mail', sendSubscriptionRequest);


export default router;