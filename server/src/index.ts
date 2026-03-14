import express from 'express';
import colors from 'colors';
import cors from 'cors';
import http from 'http';
import authRoute from './routes/authRoutes';
import subscription from './routes/subscriptionRoute';
import db from './models';
// import { createClientDatabase } from './services/createdb.service';
// import verifyAuth from './middlewares/verify-auth.middleware';
import passport from 'passport';
import { jwtStrategy } from './utils/jwt-strategy';
import { errorHandler } from './middlewares/error-handler.middleware';
import verifyAuth from './middlewares/verify-auth.middleware';
import dbConnectRoute from './routes/dbConnectRoute';
import dynamicRoute from './routes/dynamicRoute';
import talkSightRoute from './routes/talkSightRoute';
import chatListRoute from './routes/chatListRoute';
import chatHistoryRoute from './routes/chatHistoryRoute';
import userTokenRoute from './routes/userTokenRoutes';
import contactRoutes from './routes/contactRoutes';
import customTalksRoute from './routes/customTalksRoute';
import predictiveRoute from './routes/predictiveRoute';
import suggestedQuestionsRoute from './routes/suggestedQuestionsRoute';
import { FRONTEND_URL } from './config/env.config';

const app = express();
const PORT = process.env.PORT || 5001;

const server = http.createServer(app);





app.use(
  cors({
    origin: FRONTEND_URL || 'http://localhost:8080',
    credentials: true,
  })
);

app.use(express.json());

passport.use(jwtStrategy);
app.use(passport.initialize());



app.use('/auth', authRoute);
app.use('/subscription', verifyAuth, subscription);
app.use("/db", verifyAuth, dbConnectRoute);
app.use('/dynamicdashboard', verifyAuth, dynamicRoute);
app.use('/talk', verifyAuth, talkSightRoute);
app.use('/talk', verifyAuth, suggestedQuestionsRoute);
app.use('/chatlist', verifyAuth, chatListRoute);
app.use('/chatHistory', verifyAuth, chatHistoryRoute);
app.use('/userToken', verifyAuth, userTokenRoute);
app.use('/contact', contactRoutes);
app.use('/custom-talks', verifyAuth, customTalksRoute);
app.use('/predictiveanalysis', verifyAuth, predictiveRoute);

app.get('/', (_, res) => {
  res.send('Node backend running!');
});

const startServer = async () => {
  try {
    console.log(colors.green(`START - DB Connection Test`.bgRed));
    await db.sequelize.authenticate();
    console.log(colors.green(`COMPLETED - DB Connection Test`.bgGreen));

    // Optional: Uncomment if you need schema sync
    // console.log('\x1b[36m%s\x1b[0m', '*********************** START - DB SYNC ***********************');
    await db.sequelize.sync();
    // console.log('\x1b[36m%s\x1b[0m', '*********************** COMPLETED - DB SYNC ***********************');

    // Initialize cron jobs before starting the server
    // await initializeCronJobs();

    server.listen(PORT, () => {
      console.log(colors.green(`Server started on port ${PORT}`.bgMagenta));
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
};

startServer();

app.use(errorHandler);

export { app };