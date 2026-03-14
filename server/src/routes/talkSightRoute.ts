import express from "express";
import { taskSightController } from "../controllers/taskSightController";




const talkSightRoute = express.Router();

talkSightRoute.post("/talksight",taskSightController);

export default talkSightRoute;
