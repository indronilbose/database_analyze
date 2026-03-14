import { Strategy, ExtractJwt } from 'passport-jwt';
import db from '../models';

const opts: any = {
    jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
    secretOrKey: process.env.JWT_SECRET_FOR_ACCESS_TOKEN,
};

export const jwtStrategy = new Strategy(
    opts,
    async (jwt_payload: any, next: any) => {
        const { userId } = jwt_payload;
        const user = await db.user.findOne({
            where: { id: userId },
            raw: true
        });
        if (user) {
            next(null, user);
        } else {
            next(null, false);
        }
    }
);
