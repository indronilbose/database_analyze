import express from "express";
import multer from "multer";
import { customTalksUpload, customTalksChat } from "../controllers/customTalksController";

const customTalksRoute = express.Router();
const upload = multer({
    storage: multer.memoryStorage(),
    fileFilter: (req, file, cb) => {
        const allowedMimes = [
            'application/pdf',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // xlsx
            'application/vnd.ms-excel', // xls
            'application/vnd.openxmlformats-officedocument.presentationml.presentation', // pptx
            'application/vnd.ms-powerpoint', // ppt
            'application/vnd.openxmlformats-officedocument.presentationml.slideshow', // ppsx
            'image/png',
            'image/jpeg', // jpg, jpeg
        ];
        if (allowedMimes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('Invalid file type. Only PDF, Excel, PowerPoint, and Images are allowed.'));
        }
    }
});

customTalksRoute.post("/upload", upload.any(), customTalksUpload);
customTalksRoute.post("/chat", customTalksChat);

export default customTalksRoute;
