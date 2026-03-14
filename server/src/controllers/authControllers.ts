import { RequestHandler } from 'express';
import db from '../models';
import { acceptInvitationService, cancelInvitationService, getPendingInvitationsForOrg, inviteUserService, resetPassword, sendResetPasswordMail, signIn, signup, updateUserPassword, updateUserProfile } from '../services/auth.service';
import { comparePassword } from '../utils/auth-utils';
import { BadRequestError } from '../utils/errors/bad-request.error';

export const handleSignUp: RequestHandler = async (req, res, next) => {
  try {
    const payload = req.body;
    const result = await signup(payload);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

export const handleSignIn: RequestHandler = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      throw new BadRequestError('email or password is required');
    const result = await signIn(email, password);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

export const handleSendResetPasswordEmail: RequestHandler = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) throw new BadRequestError('Email is required');
    const result = await sendResetPasswordMail(email);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

export const handleResetPassword: RequestHandler = async (req, res, next) => {
  try {
    const { email, newPassword } = req.body;
    const result = await resetPassword(email, newPassword);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

export const handleDeleteUser: RequestHandler = async (req, res, next) => {
  const t = await db.sequelize.transaction();
  try {
    const { id } = req.params;
    if (!id) throw new BadRequestError('User ID is required');

    const requester = req.user as { id: string; ai_organization_id: string; role?: string };
    if (requester?.role !== 'Admin') {
      throw new BadRequestError('Unauthorized: Admin role required');
    }
    const requesterOrgId = requester?.ai_organization_id;

    if (!requesterOrgId) {
      throw new BadRequestError('Unauthorized: Organization ID not found');
    }

    // Handle Invitation Cancellation
    if (id.startsWith('inv_')) {
      const token = id.replace('inv_', '');
      const result = await cancelInvitationService(token, requesterOrgId);
      await t.commit();
      res.status(200).json(result);
      return;
    }

    const user: any = await db.user.findByPk(id, { transaction: t });
    if (!user) throw new BadRequestError('User not found');

    if (requesterOrgId !== user.ai_organization_id) {
      throw new BadRequestError('Unauthorized: You cannot delete users from other organizations');
    }

    // CHECK IF ADMIN IS DELETING THEMSELVES
    if (user.id === requester.id) {
      // 1. DELETE ALL REGISTER_USERS FOR THE ORGANIZATION
      await db.registerUser.destroy({
        where: { organization_id: requesterOrgId },
        transaction: t,
      });

      // 2. DELETE ALL USERS IN THE ORGANIZATION
      await db.user.destroy({
        where: { ai_organization_id: requesterOrgId },
        transaction: t,
      });

      // 3. DELETE SUBSCRIPTIONS FOR THE ADMIN
      await db.subscription.destroy({
        where: { user_id: user.id },
        transaction: t,
      });

      // 4. DELETE THE ORGANIZATION
      await db.organization.destroy({
        where: { id: requesterOrgId },
        transaction: t,
      });
    } else {
      // ADMIN DELETING A MEMBER
      // 1. DELETE REGISTER_USERS FOR THIS MEMBER
      await db.registerUser.destroy({
        where: { user_id: user.id },
        transaction: t,
      });

      // 2. DELETE THE USER
      await user.destroy({ transaction: t });
    }

    await t.commit();

    res.status(200).json({
      success: true,
      message: user.id === requester.id
        ? 'Account and all related organization data deleted successfully'
        : 'User deleted successfully',
    });
  } catch (error) {
    await t.rollback();
    next(error);
  }
};

export const handleUpdateUser: RequestHandler = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { first_name, last_name, role, status } = req.body;

    if (!id) throw new BadRequestError('User ID is required');

    const requester = req.user as { id: string; ai_organization_id: string; role?: string };
    if (requester?.role !== 'Admin') {
      throw new BadRequestError('Unauthorized: Admin role required');
    }
    const requesterOrgId = requester?.ai_organization_id;

    if (!requesterOrgId) {
      throw new BadRequestError('Unauthorized: Organization ID not found');
    }

    const user: any = await db.user.findByPk(id);
    if (!user) throw new BadRequestError('User not found');

    if (requesterOrgId !== user.ai_organization_id) {
      throw new BadRequestError('Unauthorized: You cannot update users from other organizations');
    }

    if (first_name) user.first_name = first_name;
    if (last_name) user.last_name = last_name;
    if (role) user.role = role;
    if (status) user.status = status;

    await user.save();

    res.status(200).json({
      success: true,
      message: 'User updated successfully',
      data: {
        id: user.id,
        first_name: user.first_name,
        last_name: user.last_name,
        email: user.email,
        role: user.role,
        status: user.status || 'active',
      },
    });
  } catch (error) {
    next(error);
  }
};

export const handleUpdateUserProfile: RequestHandler = async (req, res, next) => {
  try {
    const payload = req.body;
    const result = await updateUserProfile(payload);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

export const inviteUser: RequestHandler = async (req, res, next) => {
  try {
    const { email, role } = req.body;
    const user = req.user as { id: string; ai_organization_id: string; role?: string };
    if (user?.role !== 'Admin') {
      throw new BadRequestError('Unauthorized: Admin role required');
    }
    const invitedBy = user?.id || req.body.user_id;
    const organizationId = user?.ai_organization_id;

    if (!organizationId) {
      throw new Error("Organization ID not found in auth context");
    }

    const result = await inviteUserService({
      email,
      role,
      invitedBy,
      organizationId
    });

    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
};

export const handleAcceptInvitation: RequestHandler = async (req, res, next) => {
  try {
    const { token } = req.body;
    const result = await acceptInvitationService(token);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

export const handleChangePassword: RequestHandler = async (req, res, next) => {
  try {
    const { id, currentPassword, newPassword } = req.body;

    if (!id || !currentPassword || !newPassword) {
      throw new BadRequestError('User ID, current password, and new password are required');
    }
    const user: any = await db.user.findByPk(id, { raw: true });
    if (!user) {
      throw new BadRequestError('User not found');
    }
    const isCurrentPasswordValid = await comparePassword(user.password, currentPassword);
    if (!isCurrentPasswordValid) {
      throw new BadRequestError('Current password is incorrect');
    }
    const result = await updateUserPassword(user.email, newPassword);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

export const getOrganizationUsers: RequestHandler = async (req, res, next) => {
  try {
    const organizationId = (req as any).user.ai_organization_id;
    const users = await db.user.findAll({
      where: { ai_organization_id: organizationId },
      attributes: ['id', 'first_name', 'last_name', 'email', 'role', 'created_at'],
      order: [['created_at', 'DESC']]
    });
    const usersWithStatus = users.map(user => ({
      ...user.toJSON(),
      status: 'active'
    }));
    const invitationRows = getPendingInvitationsForOrg(organizationId);

    res.status(200).json({
      success: true,
      data: [...invitationRows, ...usersWithStatus]
    });
  } catch (error) {
    next(error);
  }
};