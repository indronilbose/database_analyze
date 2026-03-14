import {
    scrypt,
    randomBytes,
    // createHash,
    // createCipheriv,
    // createDecipheriv,
} from 'crypto';

import { promisify } from 'util';
import JWT, { Secret } from 'jsonwebtoken';
// import otpGenerator from 'otp-generator';
import {
    JWT_ISSUER,
    JWT_SECRET_FOR_ACCESS_TOKEN,
    JWT_SECRET_FOR_REFRESH_TOKEN,
} from '../config/env.config';
import { BadRequestError } from '../utils/errors/bad-request.error';
import db from '../models';


const scryptAsync = promisify(scrypt);

export const getPasswordHash = async (password: string) => {
    const salt = randomBytes(8).toString('hex');
    const buf = (await scryptAsync(password, salt, 64)) as Buffer;
    return `${buf.toString('hex')}.${salt}`;
};

export const comparePassword = async (
    storedPassword: string,
    suppliedPassword: string
) => {
    const [hashedPassword, salt] = storedPassword.split('.');
    const buf = (await scryptAsync(suppliedPassword, salt, 64)) as Buffer;
    return buf.toString('hex') === hashedPassword;
};

export const generateToken = (
    user: any,
    secret: JWT.Secret,
    expiresIn: number
) => {
    const payload = {
        userId: user.id,
    };
    const options: JWT.SignOptions = {
        algorithm: 'HS256',
        expiresIn,
        issuer: JWT_ISSUER,
    };
    const token = JWT.sign(payload, secret, options);
    return token;
};

export const generateAccessToken = (user: any) =>
    generateToken(
        user,
        String(JWT_SECRET_FOR_ACCESS_TOKEN),
        Number(process.env.JWT_ACCESS_TOKEN_EXPIRY_SECONDS)
    );

export const generateRefreshToken = (user: any) =>
    generateToken(
        user,
        String(JWT_SECRET_FOR_REFRESH_TOKEN),
        Number(process.env.JWT_REFRESH_TOKEN_EXPIRY_SECONDS)
    );

export const verifyRefreshToken = (refreshToken: string) => {
    const privateKey: Secret = String(JWT_SECRET_FOR_REFRESH_TOKEN);
    const tokenDetails = JWT.verify(refreshToken, privateKey);
    return tokenDetails;
};

interface SubscriptionCheck {
  hasMinutes: boolean;
  remainingMinutes: number;
  subscription?: {
    id?: string;
    user_id: string;
    total_minutes: number;
    used_minutes: number;
    status: 'active' | 'inactive' | 'expired';
    start_date?: string;
    end_date?: string;
  };
}

export const checkUserMinutes = async (userId: string): Promise<SubscriptionCheck> => {
  try {
    const subscription = await db.subscription.findOne({
      where: { user_id: userId },
      raw: true,
    });

    if (!subscription) {
      throw new BadRequestError('No subscription found for user');
    }

    if (subscription.status !== 'active') {
      throw new BadRequestError('Subscription is inactive or expired');
    }

    if (subscription.end_date && new Date(subscription.end_date) < new Date()) {
      await db.subscription.update(
        { status: 'expired' },
        { where: { id: subscription.id } }
      );
      throw new BadRequestError('Subscription has expired');
    }

    const remainingMinutes = subscription.total_minutes;

    if (remainingMinutes <= 0) {
      throw new BadRequestError('No remaining minutes available');
    }

    return {
      hasMinutes: true,
      remainingMinutes,
      subscription,
    };
  } catch (error) {
    console.log(error)
    throw error;
  }
};