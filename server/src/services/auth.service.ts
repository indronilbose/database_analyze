import { comparePassword, generateAccessToken, generateRefreshToken, getPasswordHash } from "../utils/auth-utils";
import { UserRole } from "../utils/common.constant";
import { BadRequestError } from "../utils/errors/bad-request.error";
import { InvalidCredentialsError } from "../utils/errors/invalid-credentials.error";
import { getPasswordResetEmailHtml } from "../utils/htmlTemplates/sendPasswordHtml";
import { getWelcomeEmailHtml } from "../utils/htmlTemplates/sendWelcomeEmailHtml";
import { sendEmail } from "../utils/mailer";
import { createNewUser, destroyUser, getUser, updateUser } from "./user.service";
import db from '../models';
import { format } from 'date-fns';
import { getInvitationEmailHtml } from "../utils/htmlTemplates/sendInvitationEmailHtml";
import { FRONTEND_URL } from "../config/env.config";
import JWT from 'jsonwebtoken';

export const signup = async (payload: any) => {

  console.log("Signup payload:", payload);
  const { email, password, firstName, lastName, role, phn_number, company } = payload;
  const loginLink = `${FRONTEND_URL}/auth`;
  if (!email || !password || !firstName || !lastName || !role)
    throw new BadRequestError('Missing required fields');

  const isExists = await getUser(email);
  if (isExists) throw new BadRequestError('Email already exists');

  // CREATE ORGANIZATION FIRST
  const organization: any = await db.organization.create({
    first_name: firstName,
    last_name: lastName,
    phn_number,
    email,
    company,
  }, { returning: true, raw: true });

  const user: any = await createNewUser(
    email,
    firstName,
    lastName,
    role,
    organization.id,
    password,
    email,
    phn_number,
    company
  );

  //ADD INTIAL SUBSCRIPTION
  await db.subscription.create({
    user_id: user.id,
    total_minutes: 10,
    used_minutes: 0,
    status: 'active',
    start_date: format(new Date(), 'yyyy-MM-dd'),
  });

  const activationLink = `${loginLink}`;
  await sendEmail({
    to: email,
    subject: 'Geneilytics New User Account',
    html: getWelcomeEmailHtml(firstName, activationLink, FRONTEND_URL as string),
  });

  return user;
};


export const signIn = async (email: string, password: string) => {
  const user: any = await getUser(email);
  if (!user) throw new InvalidCredentialsError('Invalid email or password');

  const verifiedPassword = await comparePassword(user.password, password);
  if (!verifiedPassword) throw new InvalidCredentialsError('Invalid email or password');

  const subscription = await db.subscription.findOne({
    where: { user_id: user.id },
    raw: true,
  });


  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);
  delete user.password;

  return { accessToken, refreshToken, user, subscription: subscription || undefined };
};

export const sendResetPasswordMail = async (email: string) => {
  if (!email) throw new BadRequestError('Email is required');

  const user = await getUser(email);
  if (!user) throw new BadRequestError('User with this email does not exist');

  const resetUrl = `${FRONTEND_URL}/forgot-password?email=${email}`;

  await sendEmail({
    to: email,
    subject: 'Reset your Password',
    text: `Please visit ${resetUrl} to reset your password. This link will expire in 1 hour.`,
    html: getPasswordResetEmailHtml(resetUrl, FRONTEND_URL as string),
  });

  return { success: true, message: 'Reset password email sent' };
};

export const resetPassword = async (email: string, newPassword: string) => {
  if (!email || !newPassword)
    throw new BadRequestError('Email and new password are required');

  const user = await getUser(email);
  if (!user) throw new BadRequestError('User not found');

  const hashedPassword = await getPasswordHash(newPassword);
  await user.update({ password: hashedPassword });

  return { success: true, message: 'Password reset successfully' };
};

export const deleteUser = async (email: string) => {
  if (!email) throw new BadRequestError('Email is required');

  const isDeleted = await destroyUser(email);
  if (!isDeleted)
    throw new BadRequestError('Invalid id or already deleted!');

  return { success: true, message: 'User deleted successfully' };
};

export const updateUserProfile = async (payload: any) => {
  const { id, firstName, lastName, role, email, phn_number } = payload;
  if (!id) throw new BadRequestError('User id is required');

  const [count, userList] = await updateUser(
    id,
    firstName,
    lastName,
    role,
    email,
    phn_number
  );

  if (!count || !userList.length)
    throw new BadRequestError('Invalid id or user not found!');

  const updatedUser = userList[0].dataValues;

  return {
    success: true,
    message: 'User updated successfully',
    data: {
      id: updatedUser.id,
      email: updatedUser.email,
      firstName: updatedUser.first_name,
      lastName: updatedUser.last_name,
      role: updatedUser.role,
      phn_number: updatedUser.phn_number,
    },
  };
};

export const inviteUserService = async (payload: {
  email: string;
  role: string;
  invitedBy: string;
  organizationId: string;
}) => {
  const { email, role, invitedBy, organizationId } = payload;

  if (!email || !role || !invitedBy || !organizationId) {
    throw new BadRequestError('All fields are required');
  }
  const existingUser = await getUser(email);
  if (existingUser) {
    throw new BadRequestError('User with this email already exists');
  }

  const defaultPassword = generateDefaultPassword();
  const invitationToken = JWT.sign(
    {
      email,
      role,
      invitedBy,
      organizationId,
      defaultPassword,
      type: 'invite',
    },
    String(process.env.JWT_SECRET_FOR_ACCESS_TOKEN),
    { expiresIn: '7d', issuer: process.env.JWT_ISSUER }
  );

  const acceptLink = `${FRONTEND_URL}/auth?acceptInvite=${encodeURIComponent(invitationToken)}`;
  pendingInvitations.push({
    token: invitationToken,
    email,
    role,
    ai_organization_id: organizationId,
    invited_by: invitedBy,
    status: 'invitation_sent',
    created_at: new Date(),
    defaultPassword,
  });

  const loginLink = `${FRONTEND_URL}/auth`;
  await sendEmail({
    to: email,
    subject: 'Invitation to Join Geneilytics',
    html: getInvitationEmailHtml(loginLink, email, defaultPassword, role, acceptLink),
  });

  return {
    success: true,
    message: 'Invitation sent successfully',
    data: { email, role }
  };
};

export const acceptInvitationService = async (token: string) => {
  if (!token) throw new BadRequestError('Invitation token is required');

  let payload: any;
  try {
    payload = JWT.verify(token, String(process.env.JWT_SECRET_FOR_ACCESS_TOKEN));
  } catch (err) {
    throw new BadRequestError('Invalid or expired invitation token');
  }

  const { email, role, invitedBy, organizationId, defaultPassword } = payload || {};
  if (!email || !role || !organizationId || !defaultPassword) {
    throw new BadRequestError('Invalid invitation payload');
  }
  const existingUser = await getUser(email);
  if (existingUser) {
    return { success: true, message: 'Invitation already accepted' };
  }
  const invitationIndex = pendingInvitations.findIndex(
    inv => inv.token === token && inv.email === email && inv.ai_organization_id === organizationId
  );
  if (invitationIndex < 0) throw new BadRequestError('Invitation not found');
  const invitation = pendingInvitations[invitationIndex];
  const inviter: any = await (db as any).user.findByPk(invitedBy, { raw: true });
  const inviterCompany = inviter?.company || '';

  const user: any = await createNewUser(
    email,
    'User',
    '',
    role,
    organizationId,
    invitation.defaultPassword,
    email,
    '',
    inviterCompany
  );

  pendingInvitations.splice(invitationIndex, 1);

  return { success: true, message: 'Invitation accepted', data: { id: user.id, email: user.email } };
};

export const updateUserPassword = async (email: string, newPassword: string) => {
  if (!email || !newPassword) {
    throw new BadRequestError('Email and new password are required');
  }

  const user = await getUser(email);
  if (!user) throw new BadRequestError('User not found');

  const hashedPassword = await getPasswordHash(newPassword);
  await user.update({ password: hashedPassword });

  return { success: true, message: 'Password updated successfully' };
};

const generateDefaultPassword = (): string => {
  const length = 12;
  const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*';
  let password = '';
  for (let i = 0; i < length; i++) {
    password += charset.charAt(Math.floor(Math.random() * charset.length));
  }
  return password;
};

type PendingInvitation = {
  token: string;
  email: string;
  role: string;
  ai_organization_id: string;
  invited_by: string;
  status: 'invitation_sent';
  created_at: Date;
  defaultPassword: string;
};

const pendingInvitations: PendingInvitation[] = [];

export const cancelInvitationService = async (token: string, orgId: string) => {
  const invitationIndex = pendingInvitations.findIndex(
    inv => inv.token === token && inv.ai_organization_id === orgId
  );
  if (invitationIndex < 0) throw new BadRequestError('Invitation not found');
  pendingInvitations.splice(invitationIndex, 1);
  return { success: true, message: 'Invitation cancelled successfully' };
};

export const getPendingInvitationsForOrg = (orgId: string) =>
  pendingInvitations
    .filter(inv => inv.ai_organization_id === orgId)
    .map(inv => ({
      id: `inv_${inv.token}`,
      first_name: '',
      last_name: '',
      email: inv.email,
      role: inv.role,
      status: 'invitation_sent' as const,
      created_at: inv.created_at,
      isInvitation: true,
    }));