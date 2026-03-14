import express from "express";
import { chatListController, deleteChatController, renameChatController } from "../controllers/chatListController";

const chatListRoute = express.Router();

chatListRoute.post("/", chatListController);
chatListRoute.post("/rename_chat", renameChatController);
chatListRoute.post("/delete_chat", deleteChatController);

export default chatListRoute;