import { DataTypes, Sequelize } from 'sequelize';

const UserModel = (sequelize: Sequelize, _Sequelize: any) => {
    const User = sequelize.define(
        'users',
        {
            id: {
                type: DataTypes.UUID,
                defaultValue: DataTypes.UUIDV4,
                primaryKey: true,
            },
            first_name: {
                type: DataTypes.TEXT,
            },
            last_name: {
                type: DataTypes.TEXT,
            },
            password: {
                type: DataTypes.STRING,
                allowNull: true
            },
            created_at: {
                type: DataTypes.DATE,
                defaultValue: DataTypes.NOW,
            },
            role: {
                type: DataTypes.TEXT,
            },
            ai_organization_id: {
                type: DataTypes.UUID,
            },
            email: {
                type: DataTypes.TEXT,
            },
            start_date: {
                type: DataTypes.DATEONLY,
            },
            end_date: {
                type: DataTypes.DATEONLY,
            },
            client_schema: {
                type: DataTypes.STRING,
            },
            client_server: {
                type: DataTypes.STRING,
            },
            client_user: {
                type: DataTypes.STRING,
            },
            client_pass: {
                type: DataTypes.STRING,
            },
            phn_number: {
                type: DataTypes.STRING(15),
                allowNull: true
              },
              company: {
                type: DataTypes.STRING,
                allowNull: true
              }
        },
        {
            timestamps: false
        }
    );
    return User;
};

export default UserModel;
