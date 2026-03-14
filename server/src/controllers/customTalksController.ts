import { Request, Response } from "express";
import type { RequestHandler } from "express";
import axios from "axios";
import FormData from "form-data";

interface AuthenticatedRequest extends Request {
    user?: {
        id: string;
        [key: string]: any;
    };
}

const FLASK_BASE_URL = process.env.VITE_FLASK_BASE_URL;

export const customTalksUpload: RequestHandler = async (
    req: AuthenticatedRequest,
    res: Response
): Promise<void> => {
    try {
        const userId = req.user?.id || req.body.user_id;
        const chatId = req.body.chat_id;
        const files = req.files as Express.Multer.File[];

        if (!userId || !chatId) {
            res.status(400).json({ error: "user_id and chat_id are required" });
            return;
        }

        if (!files || files.length === 0) {
            res.status(400).json({ error: "No files uploaded" });
            return;
        }

        const pythonApiUrl = `${FLASK_BASE_URL}/custom_talks/upload`;
        const formData = new FormData();
        formData.append("user_id", userId);
        formData.append("chat_id", chatId);

        files.forEach((file, index) => {
            formData.append(`file_${index}`, file.buffer, {
                filename: file.originalname,
                contentType: file.mimetype,
            });
        });

        const response = await axios.post(pythonApiUrl, formData, {
            headers: {
                ...formData.getHeaders(),
            },
        });

        res.json(response.data);
    } catch (error: any) {
        console.error("Error calling Python API for Custom Talks Upload:", error.message);
        res.status(500).json({
            error: "Failed to upload files to Python API",
            details: error.response?.data || error.message,
        });
    }
};

export const customTalksChat: RequestHandler = async (
    req: AuthenticatedRequest,
    res: Response
): Promise<void> => {
    try {
        const userId = req.user?.id || req.body.user_id;
        const { chat_id, question } = req.body;

        if (!userId || !chat_id || !question) {
            res.status(400).json({ error: "user_id, chat_id, and question are required" });
            return;
        }

        const pythonApiUrl = `${FLASK_BASE_URL}/custom_talks/chat`;
        const payload = {
            user_id: userId,
            chat_id,
            question: question.trim(),
        };

        const response = await axios.post(pythonApiUrl, payload);
        res.json(response.data);
    } catch (error: any) {
        console.error("Error calling Python API for Custom Talks Chat:", error.message);
        res.status(500).json({
            error: "Failed to get response from Python API",
            details: error.response?.data || error.message,
        });
    }
};
