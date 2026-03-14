import { Sequelize, ModelStatic, Model } from 'sequelize';
import config from '../config/db.config';
import UserModel from './user.model';
import SubscriptionModel from './subscriptionModel';
import OrganizationModel from './organization.model';
import RegisterUserModel from './registeruser.model';

interface SubscriptionAttributes {
  id?: string;
  user_id: string;
  total_minutes: number;
  used_minutes: number;
  status: 'active' | 'inactive' | 'expired';
  start_date?: string;
  end_date?: string;
  created_at?: Date;
  updated_at?: Date;
}

// DEFINE INTERFACE FOR SUBSCRIPTION INSTANCE
interface SubscriptionInstance extends Model<SubscriptionAttributes>, SubscriptionAttributes { }

// DEFINE INTERFACE FOR REGISTER USER INSTANCE
interface RegisterUserAttributes {
  id?: number;
  user_id: string;
  organization_id?: string;
  db_type: string;
  mongo_url?: string;
  host?: string;
  database_name?: string;
  username?: string;
  password?: string;
  tables?: any;
  metadata?: any;
  created_at?: Date;
  name?: string;
  port?: number;
  is_selected?: boolean;
  selected_at?: Date | null;
  currency?: string;
  predefined_questions?: any;
  ai_suggestion_question?: any;
}

interface RegisterUserInstance extends Model<RegisterUserAttributes>, RegisterUserAttributes { }

// DEFINE A TYPE FOR MODELS WITH AN OPTIONAL ASSOCIATE METHOD
interface ModelWithAssociate extends ModelStatic<Model<any, any>> {
  associate?: (models: { [key: string]: ModelStatic<Model<any, any>> }) => void;
}

// SPECIFIC TYPE FOR THE SUBSCRIPTION MODEL
interface SubscriptionModelWithAssociate extends ModelStatic<SubscriptionInstance> {
  associate?: (models: { [key: string]: ModelStatic<Model<any, any>> }) => void;
}

// SPECIFIC TYPE FOR THE REGISTER USER MODEL
interface RegisterUserModelWithAssociate extends ModelStatic<RegisterUserInstance> {
  associate?: (models: { [key: string]: ModelStatic<Model<any, any>> }) => void;
}

// FUNCTION TO GET SEQUELIZE INSTANCE
export const getSequelizeInstance = (dbName: string) => {
  return new Sequelize(dbName, config.USER, config.PASSWORD, {
    host: config.HOST,
    dialect: config.dialect,
    logging: false,
    define: {
      timestamps: false,
    },
    pool: {
      max: config.pool.max,
      min: config.pool.min,
      acquire: config.pool.acquire,
      idle: config.pool.idle,
    },
  });
};

const sequelize = getSequelizeInstance(config.DB);

// INITIALIZE ALL MODELS
const db: {
  Sequelize: typeof Sequelize;
  sequelize: Sequelize;
  user: ModelWithAssociate;
  subscription: SubscriptionModelWithAssociate;
  organization: ModelWithAssociate;
  registerUser: RegisterUserModelWithAssociate;
} = {
  Sequelize: Sequelize,
  sequelize: sequelize,
  user: UserModel(sequelize, Sequelize),
  subscription: SubscriptionModel(sequelize, Sequelize) as SubscriptionModelWithAssociate,
  organization: OrganizationModel(sequelize, Sequelize),
  registerUser: RegisterUserModel(sequelize, Sequelize) as RegisterUserModelWithAssociate,
};

// SET UP OF ASSOCIATIONS
(['user', 'subscription', 'organization', 'registerUser'] as const).forEach((modelName) => {
  const model = db[modelName];
  if ('associate' in model && typeof model.associate === 'function') {
    model.associate(db as unknown as { [key: string]: ModelStatic<Model<any, any>> });
  }
});

// Optional: Sync database (uncomment for development, use cautiously in production)
// db.user.sync({ alter: true }).then(() => console.log('User table synced')).catch((error: any) => console.error('Error syncing user table:', error));
// db.subscription.sync({ alter: true }).then(() => console.log('Subscription table synced')).catch((error: any) => console.error('Error syncing subscription table:', error));
// db.registerUser.sync({ alter: true }).then(() => console.log('RegisterUser table synced')).catch((error: any) => console.error('Error syncing registerUser table:', error));

export default db;