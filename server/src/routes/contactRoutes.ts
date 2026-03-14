import express from 'express';
import { sendContactEmail } from '../controllers/contactController';


const contactRoutes = express.Router();

contactRoutes.post('/send-email', sendContactEmail);

export default contactRoutes;