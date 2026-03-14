import { Request, Response } from "express";
import type { RequestHandler } from "express";
import axios from "axios";

interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    [key: string]: any;
  };
  body: {
    pk_id?: number;
    question?: string;
    chat_id?: string;
  };
}

const FLASK_BASE_URL = process.env.VITE_FLASK_BASE_URL;

export const taskSightController: RequestHandler = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const { pk_id, question, chat_id } = req.body;


    if (!question) {
      console.error(" Missing question");
      res.status(400).json({ error: "Question is required" });
      return;
    }

    const pythonApiUrl = `${FLASK_BASE_URL}/talksight`;


    const payload = {
      pk_id,
      chat_id,
      question: question.trim(),
    };




    const response = await axios.post(pythonApiUrl, payload);


    res.json(response.data);
  } catch (error: any) {
    console.error(" Error calling Python API for TaskSight");

    if (axios.isAxiosError(error)) {
      if (error.response) {
        console.error("Python API responded with error:", error.response.data);
        res.status(error.response.status || 500).json({
          error: "Python API error",
          details: error.response.data,
        });
        return;
      }
    }

    console.error("Node error:", error.message || error);
    res.status(500).json({
      error: "Failed to process request",
      details: error.message || String(error),
    });
  }
};