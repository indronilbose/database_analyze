import { Request, Response } from "express";
import type { RequestHandler } from "express";
import axios from "axios";
import { MongoClient } from "mongodb";
import colors from 'colors';

if (!process.env.MONGO_URL) {
    throw new Error("MONGO_URL is missing in .env");
}

// const MONGO_URL = "mongodb://root:RootPass123!@localhost:27017/admin?retryWrites=true&w=majority";
const MONGO_URL = process.env.MONGO_URL;
// mongodb://root:RootPass123!@localhost:27017/admin?retryWrites=true&w=majority

const client = new MongoClient(MONGO_URL);

let chatSessions: any;
let chatMessages: any;

(async () => {
    try {
        await client.connect();
        const db = client.db("chat_database");
        chatSessions = db.collection("chat_sessions");
        chatMessages = db.collection("chat_messages");
        console.log(colors.bgBlue(`MongoDB connected (Node.js)`));
    } catch (err) {
        console.error(colors.bgYellow(`MongoDB connection failed:\n`), err);
    }
})();

interface AuthenticatedRequest extends Request {
    user?: {
        id: string;
        [key: string]: any;
    };
}

export const chatListController: RequestHandler = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
        const userId = req.user?.id || req.body.user_id;

        if (!userId) {
            res.status(401).json({ error: "User not authenticated or ID missing" });
            return;
        }

        if (!process.env.VITE_FLASK_BASE_URL) {
            res
                .status(400)
                .json({ error: "Flask base url is not provided" });
            return;
        }
        const { page, page_size } = req.body;
        const flaskBaseUrl = process.env.VITE_FLASK_BASE_URL;
        const pythonApiUrl = `${flaskBaseUrl}/get_chat_list`;
        const payload = { user_id: userId, page, page_size };
        const response = await axios.post(pythonApiUrl, payload);
        res.json(response.data);
    } catch (error: any) {
        if (error.response) {
            console.error("Python API responded with error:", error.response.data);
        } else {
            console.error("Node error:", error.message || error);
        }
        res.status(500).json({
            error: "Failed to fetch chat history",
            details: error.response?.data || error.message || String(error)
        });
    }
};

export const renameChatController: RequestHandler = async (
    req: AuthenticatedRequest,
    res: Response
): Promise<void> => {
    try {
        const { chat_id, chat_title } = req.body;

        if (!chat_id || !chat_title || chat_title.trim() === "") {
            res.status(400).json({ error: "chat_id and chat_title are required" });
            return;
        }

        const session = await chatSessions.findOne({ chat_id });
        if (!session) {
            res.status(404).json({ error: "Chat session not found" });
            return;
        }

        await chatSessions.updateOne(
            { chat_id },
            { $set: { chat_title } }
        );

        res.json({
            success: true,
            message: "Chat title updated successfully",
            updated_chat_id: chat_id,
            chat_title,
        });
    } catch (error: any) {
        console.error("Error updating chat title:", error.message);
        res.status(500).json({
            error: "Failed to update chat title",
            details: error.message,
        });
    }
};

export const deleteChatController: RequestHandler = async (req, res) => {
    try {
        const { chat_id } = req.body;
        if (!chat_id) {
            res.status(400).json({ error: "chat_id is required" });
            return;
        }

        const session = await chatSessions.findOne({ chat_id });
        if (!session) {
            res.status(404).json({ error: "Chat not found" });
            return;
        }

        await chatSessions.deleteOne({ chat_id });
        await chatMessages.deleteMany({ chat_id });

        //  Remove `return` here
        res.json({
            success: true,
            message: "Chat session and related messages deleted",
            deleted_chat_id: chat_id,
        });
    } catch (error: any) {
        console.error("Error deleting chat:", error.message);
        res.status(500).json({
            error: "Failed to delete chat",
            details: error.message,
        });
    }
};