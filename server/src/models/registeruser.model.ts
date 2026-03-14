import { DataTypes, Sequelize, Model } from 'sequelize';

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

const RegisterUserModel = (sequelize: Sequelize, _Sequelize: any) => {
  const RegisterUser = sequelize.define<RegisterUserInstance>(
    'register_users',
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      user_id: {
        type: DataTypes.STRING(50),
        allowNull: false,
      },
      organization_id: {
        type: DataTypes.STRING(50),
        allowNull: true,
      },
      db_type: {
        type: DataTypes.STRING(50),
        allowNull: false,
      },
      mongo_url: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      host: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      database_name: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      username: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      password: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      tables: {
        type: DataTypes.JSONB,
        allowNull: true,
      },
      metadata: {
        type: DataTypes.JSONB,
        allowNull: true,
      },
      created_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
      },
      name: {
        type: DataTypes.STRING(50),
        allowNull: true,
      },
      port: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      is_selected: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      selected_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      currency: {
        type: DataTypes.STRING(10),
        allowNull: true,
      },
      predefined_questions: {
        type: DataTypes.JSONB,
        allowNull: true,
      },
      ai_suggestion_question: {
        type: DataTypes.JSONB,
        allowNull: true,
      },
    },
    {
      timestamps: false,
      tableName: 'register_users',
    }
  );

  return RegisterUser;
};

export default RegisterUserModel;