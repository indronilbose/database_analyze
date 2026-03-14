import { DataTypes, Sequelize } from 'sequelize';

const OrganizationModel = (sequelize: Sequelize, _Sequelize: any) => {
    const Organization = sequelize.define(
        'organizations',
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
            phn_number: {
                type: DataTypes.STRING(15),
                allowNull: true
            },
            email: {
                type: DataTypes.TEXT,
            },
            company: {
                type: DataTypes.STRING,
                allowNull: true
            },
            created_at: {
                type: DataTypes.DATE,
                defaultValue: DataTypes.NOW,
            },
        },
        {
            timestamps: false
        }
    );
    return Organization;
};

export default OrganizationModel;