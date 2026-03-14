import express from "express";
import { userTokenCountController } from "../controllers/userTokenController";

const userTokenRoute = express.Router();

userTokenRoute.post("/", userTokenCountController);

export default userTokenRoute;