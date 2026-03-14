import { col, fn, where } from 'sequelize';

import db from '../models';
import { getPasswordHash } from '../utils/auth-utils';

const User = db.user;

export const getUser = async (email: string) => {
    return await User.findOne({
        where: where(fn('LOWER', col('email')), email.toLowerCase()),
    });
};

export const destroyUser = async (email: string) => {
    const deletedCount = await User.destroy({ where: { email } });
    return !!deletedCount;
};

export const createNewUser = async (
    email: string,
    firstName: string,
    lastName: string,
    role: string,
    ai_organization_id: string,
    password: string,
    client_schema: string,
    phn_number?: string,
    company?: string
) => {
    const hashedPassword = await getPasswordHash(password);

    return await User.create({
        email,
        first_name: firstName,
        last_name: lastName,
        role,
        ai_organization_id,
        password: hashedPassword,
        client_schema,
        phn_number,
        company
    }, { returning: true, raw: true });
};

export const updateUser = async (
    id: string,
    firstName: string,
    lastName: string,
    role: string,
    email: string,
    phn_number: string,
) => {
    return await User.update({
        first_name: firstName,
        last_name: lastName,
        role,
        email,
        phn_number,
    }, { where: { id }, returning: true });
};