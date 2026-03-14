import { NextFunction, Response } from 'express';
import passport from 'passport';


const verifyAuth = (req: any, res: Response, next: NextFunction) => {
    passport.authenticate('jwt', { session: false }, async (err: any, user: any) => {
        try {
            
            if (err) {
                console.error('Authentication error:', err);
                return res.status(401).json({ message: 'Unauthorized', details: err.message });
            }

            if (!user) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            req.user = user;
            return next();
        } catch (authError) {
            console.error('Error during authentication process:', authError);
            return res.status(500).json({ message: 'Internal Server Error' });
        }
    })(req, res, next);
};

export default verifyAuth;
