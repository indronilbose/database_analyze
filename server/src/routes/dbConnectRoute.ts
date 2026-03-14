import express from 'express';
import { deleteDatabase, getDatabaseList, registerDB, testConnection, updateDatabase, selectDatabase, deselectDatabase, getSelectedDatabase } from '../controllers/dbConnectionController';



const dbConnectRoute = express.Router();

dbConnectRoute.post("/connection", testConnection);

// Register DB with tables
dbConnectRoute.post("/register", registerDB);

// Ask question (TalkSight)
dbConnectRoute.post("/all_list", getDatabaseList);
dbConnectRoute.patch("/update_database", updateDatabase);
dbConnectRoute.post("/delete_database", deleteDatabase);

// Selection management
dbConnectRoute.post("/select", selectDatabase);
dbConnectRoute.post("/deselect", deselectDatabase);
dbConnectRoute.get("/selected", getSelectedDatabase);
dbConnectRoute.post("/selected", selectDatabase);

export default dbConnectRoute;
