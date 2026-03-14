import express from "express";
import { dynamicDashboardController } from "../controllers/dynamicDashboardController";


const dynamicRoute = express.Router();

dynamicRoute.post("/", dynamicDashboardController);

export default dynamicRoute;
