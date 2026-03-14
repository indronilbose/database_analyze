import { DataTypes, Sequelize, ModelCtor, Model } from 'sequelize';

interface SubscriptionAttributes {
  id: string;
  user_id: string;
  total_minutes: number;
  used_minutes: number;
  status: 'active' | 'inactive' | 'expired';
  start_date: string;
  end_date?: string;
  created_at: Date;
  updated_at: Date;
}

const SubscriptionModel = (sequelize: Sequelize, _Sequelize: any) => {
  const Subscription = sequelize.define<Model<SubscriptionAttributes>>(
    'subscriptions',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      user_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: 'users',
          key: 'id',
        },
        onDelete: 'CASCADE',
      },
      total_minutes: {
        type: DataTypes.DECIMAL,
        allowNull: false,
        defaultValue: 10,
      },
      used_minutes: {
        type: DataTypes.DECIMAL,
        allowNull: false,
        defaultValue: 0,
      },
      status: {
        type: DataTypes.ENUM('active', 'inactive', 'expired'),
        allowNull: false,
        defaultValue: 'active',
      },
      start_date: {
        type: DataTypes.DATEONLY,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      end_date: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      created_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
      },
      updated_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
      },
    },
    {
      timestamps: false,
      tableName: 'subscriptions',
    }
  );

  return Subscription;
};

export default SubscriptionModel;