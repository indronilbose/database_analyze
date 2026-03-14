import { Request, Response } from "express";
import type { RequestHandler } from "express";
import axios from "axios";

interface AuthenticatedRequest extends Request {
    user?: {
        id: string;
        [key: string]: any;
    };
}

export const chatHistoryController: RequestHandler = async (
    req: AuthenticatedRequest,
    res: Response
): Promise<void> => {
    try {
        const userId = req.user?.id || req.body.user_id;
        const chatId = req.body.chat_id;

        if (!userId || !chatId) {
            res
                .status(400)
                .json({ error: "user_id and chat_id are required in request" });
            return;
        }

        if (!process.env.VITE_FLASK_BASE_URL) {
            res
                .status(400)
                .json({ error: "Flask base url is not provided" });
            return;
        }
        const flaskBaseUrl = process.env.VITE_FLASK_BASE_URL;
        const pythonApiUrl = `${flaskBaseUrl}/detailed_chat_history`;
        const response = await axios.post(pythonApiUrl, {
            user_id: userId,
            chat_id: chatId,
        });
        res.json(response.data);
    } catch (error: any) {
        if (error.response) {
            console.error(
                "Python API responded with error status:",
                error.response.status
            );
            console.error("Python API error data:", error.response.data);
        } else if (error.request) {
            console.error("No response received from Python API");
        } else {
            console.error("Node error:", error.message || error);
        }
        res.status(500).json({
            error: "Failed to fetch detailed chat history",
            details: error.response?.data || error.message || String(error),
        });
    }
};