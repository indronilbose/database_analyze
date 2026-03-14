import express from 'express';
import { getOrganizationUsers, handleDeleteUser, handleResetPassword, handleSendResetPasswordEmail, handleSignIn, handleSignUp, handleUpdateUserProfile, inviteUser, handleChangePassword, handleUpdateUser, handleAcceptInvitation } from '../controllers/authControllers';
import verifyAuth from '../middlewares/verify-auth.middleware';

const authRouter = express.Router();

authRouter.post('/signup', handleSignUp);
authRouter.post('/signin', handleSignIn);
authRouter.post('/delete', handleDeleteUser);
authRouter.put("/users-update", handleUpdateUserProfile);
authRouter.post('/forgot-password', handleSendResetPasswordEmail);
authRouter.post('/reset-password', handleResetPassword);

authRouter.delete('/users/:id', verifyAuth, handleDeleteUser);
authRouter.put('/users/:id', verifyAuth, handleUpdateUser);
// Add these routes
authRouter.post('/invite', verifyAuth, inviteUser);
authRouter.post('/accept-invite', handleAcceptInvitation);
authRouter.put('/update-password', verifyAuth, handleChangePassword);
authRouter.get('/organization-users', verifyAuth, getOrganizationUsers);

export default authRouter;