import { Request, Response } from "express";
import type { RequestHandler } from "express";
import axios from "axios";

interface AuthenticatedRequest extends Request {
    user?: {
        id: string;
        [key: string]: any;
    };
}

export const predictiveController: RequestHandler = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
        const pkId = req.body.pk_id;
        const { chat_id, question } = req.body;

        if (!pkId || !chat_id || !question) {
            res.status(400).json({ error: "Missing required fields: pk_id, chat_id, or question" });
            return;
        }

        if (!process.env.VITE_FLASK_BASE_URL) {
            res
                .status(400)
                .json({ error: "Flask base url is not provided" });
            return;
        }

        const pythonApiUrl = `${process.env.VITE_FLASK_BASE_URL}/predictive_analysis`;

        const response = await axios.post(
            pythonApiUrl,
            { pk_id: pkId, chat_id, question }
        );

        res.json(response.data);
    } catch (error: any) {
        if (error.response) {
            console.error("Python API responded with error:", error.response.data);
        } else {
            console.error("Node error:", error.message || error);
        }

        res.status(500).json({
            error: "Failed to fetch predictive analysis data",
            details: error.response?.data || error.message || String(error)
        });
    }
};
