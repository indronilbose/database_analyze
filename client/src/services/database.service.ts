import { axiosInstance } from "@/contexts/AuthContext";
import { ConnectionDetails, DatabaseType, PredefinedQuestions } from "@/types/database.types";

const AUTH_URL = import.meta.env.VITE_API_AUTH_URL;

export const databaseService = {
    fetchDatabases: async (userId: string | null, dbType: DatabaseType) => {
        const payload = {
            user_id: userId,
            db_type: dbType,
        };
        const response = await axiosInstance.post(`${AUTH_URL}/db/all_list`, payload);
        return response.data;
    },

    testConnection: async (userId: string | null, dbType: DatabaseType, details: ConnectionDetails) => {
        const payload = {
            user_id: userId,
            db_type: dbType,
            name: details.name,
            host_name: details.host,
            port: details.port,
            database_name: details.database,
            username: details.username,
            password: details.password,
        };
        const response = await axiosInstance.post(`${AUTH_URL}/db/connection`, payload);
        return response.data;
    },

    registerDatabase: async (
        userId: string | null,
        dbType: DatabaseType,
        details: ConnectionDetails,
        selectedTables: string[],
        predefinedQuestions: PredefinedQuestions,
        customPrompt?: string
    ) => {
        const payload: any = {
            user_id: userId,
            db_type: dbType,
            name: details.name,
            host_name: details.host,
            port: details.port?.toString(),
            database_name: details.database,
            username: details.username,
            password: details.password,
            object: selectedTables,
            predefined_questions: predefinedQuestions,
        };

        if (details.currency) {
            payload.currency = details.currency;
        } else {
            payload.currency = null;
        }

        if (customPrompt?.trim()) {
            payload.custom_prompt = customPrompt;
        }

        const response = await axiosInstance.post(`${AUTH_URL}/db/register`, payload);
        return response.data;
    },

    updateDatabase: async (
        userId: string | null,
        dbType: DatabaseType,
        details: ConnectionDetails,
        selectedTables: string[],
        predefinedQuestions: PredefinedQuestions,
        customPrompt?: string
    ) => {
        const payload: any = {
            user_id: userId,
            db_type: dbType,
            name: details.name,
            host_name: details.host,
            port: details.port?.toString(),
            database_name: details.database,
            username: details.username,
            password: details.password,
            object: selectedTables,
            predefined_questions: predefinedQuestions,
        };

        if (details.currency) {
            payload.currency = details.currency;
        } else {
            payload.currency = null;
        }

        if (customPrompt?.trim()) {
            payload.custom_prompt = customPrompt;
        }

        const response = await axiosInstance.patch(`${AUTH_URL}/db/update_database`, payload);
        return response.data;
    },

    deleteDatabase: async (userId: string | null, dbType: DatabaseType, databaseName: string) => {
        const payload = {
            user_id: userId,
            db_type: dbType,
            database_name: databaseName,
        };
        const response = await axiosInstance.post(`${AUTH_URL}/db/delete_database`, payload);
        return response.data;
    },

    getSelectedDatabase: async () => {
        const response = await axiosInstance.get(`${AUTH_URL}/db/selected`);
        return response.data;
    },

    deselectDatabase: async () => {
        const response = await axiosInstance.post(`${AUTH_URL}/db/deselect`);
        return response.data;
    },
};