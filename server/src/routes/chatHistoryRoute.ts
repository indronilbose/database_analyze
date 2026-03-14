import express from "express";
import { chatHistoryController } from "../controllers/chatHistoryController";

const chatHistoryRoute = express.Router();

chatHistoryRoute.post("/", chatHistoryController);

export default chatHistoryRoute;