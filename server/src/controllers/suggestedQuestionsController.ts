import axios from "axios";
import type { RequestHandler } from "express";
import { Request, Response } from "express";


// interface AuthenticatedRequest extends Request {
//     user?: {
//         id?: string;
//         [key: string]: any;
//     };
//     body: {
//         user_id: string;
//         pk_ids: number[];
//     };
// }

const FLASK_BASE_URL = process.env.VITE_FLASK_BASE_URL;

export const suggestedQuestionsController: RequestHandler = async (
    req: Request,
    res: Response
): Promise<void> => {
    try {
        const { user_id, pk_id } = req.body;

        if (!user_id || !pk_id) {
            res.status(400).json({
                status: false,
                error: "Missing required fields: user_id or pk_id"
            });
            return;
        }

        const pythonApiUrl = `${FLASK_BASE_URL}/get_questions_by_database`;

        const payload = {
            user_id,
            pk_id,
        };

        const response = await axios.post(pythonApiUrl, payload);

        res.json(response.data);
    } catch (error: any) {
        console.error("Error calling Python API for Suggested Questions");

        if (axios.isAxiosError(error)) {
            if (error.response) {
                console.error("Python API responded with error:", error.response.data);
                res.status(error.response.status || 500).json({
                    status: false,
                    error: "Python API error",
                    details: error.response.data,
                });
                return;
            }
        }

        console.error("Node error:", error.message || error);
        res.status(500).json({
            status: false,
            error: "Failed to process request",
            details: error.message || String(error),
        });
    }
};

const regenerateSuggestedQuestionsController: RequestHandler = async (
    req: Request,
    res: Response
): Promise<void> => {
    try {
        const { user_id, pk_id } = req.body;

        if (!user_id || !pk_id) {
            res.status(400).json({
                status: false,
                error: "Missing required fields: user_id or pk_id"
            });
            return;
        }

        const pythonApiUrl = `${FLASK_BASE_URL}/regenerate_suggested_questions`;

        const payload = {
            user_id,
            pk_id,
        };

        const response = await axios.post(pythonApiUrl, payload);

        res.json(response.data);
    } catch (error: any) {
        console.error("Error calling Python API for Regenerate Suggested Questions");

        if (axios.isAxiosError(error)) {
            if (error.response) {
                console.error("Python API responded with error:", error.response.data);
                res.status(error.response.status || 500).json({
                    status: false,
                    error: "Python API error",
                    details: error.response.data,
                });
                return;
            }
        }

        console.error("Node error:", error.message || error);
        res.status(500).json({
            status: false,
            error: "Failed to process request",
            details: error.message || String(error),
        });
    }
};

export const suggestedQuestionsControllers = {
    getSuggestedQuestions: suggestedQuestionsController,
    regenerateSuggestedQuestions: regenerateSuggestedQuestionsController,
};