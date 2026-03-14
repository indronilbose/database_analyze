import express from "express";
import { suggestedQuestionsControllers } from "../controllers/suggestedQuestionsController";

const suggestedQuestionsRoute = express.Router();

suggestedQuestionsRoute.post("/suggested-questions", suggestedQuestionsControllers.getSuggestedQuestions);
suggestedQuestionsRoute.post("/regenerate-suggested-questions", suggestedQuestionsControllers.regenerateSuggestedQuestions);

export default suggestedQuestionsRoute;