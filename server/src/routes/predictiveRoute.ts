import express from "express";
import { predictiveController } from "../controllers/predictiveController";

const predictiveRoute = express.Router();

predictiveRoute.post("/", predictiveController);

export default predictiveRoute;
