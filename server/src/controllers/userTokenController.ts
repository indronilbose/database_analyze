import { Request, Response } from "express";
import axios from "axios";

export const userTokenCountController = async (req: Request, res: Response): Promise<void> => {
    try {
        const { user_id } = req.body;

        console.log(" Incoming request to fetch user token count");
        console.log(" Received user_id:", user_id);

        if (!user_id) {
            console.error(" Missing required field: user_id");
            res.status(400).json({ error: "Missing required field: user_id" });
            return;
        }

        if (!process.env.VITE_FLASK_BASE_URL) {
            res
                .status(400)
                .json({ error: "Flask base url is not provided" });
            return;
        }

        const pythonApiUrl = `${process.env.VITE_FLASK_BASE_URL || "http://127.0.0.1:5006"}/user_token_count`;

        console.log(" Calling Python API at:", pythonApiUrl);
        console.log(" Payload being sent to Python:", { user_id });

        const response = await axios.post(pythonApiUrl, { user_id });

        console.log(" Python API raw response:", response.data);

        res.json(response.data);
    } catch (error: any) {
        console.error(" Error calling Python API for user token count");
        if (error.response) {
            console.error("Python API responded with error:", error.response.data);
        } else {
            console.error("Node error:", error.message || error);
        }

        res.status(500).json({
            error: "Failed to fetch user token count",
            details: error.response?.data || error.message || String(error),
        });
    }
};