import { useAuth } from "@/contexts/AuthContext";
import { databaseService } from "@/services/database.service";
import { ConnectionDetails, DatabaseType, DB_TYPES, PredefinedQuestions, RegisteredDatabase } from "@/types/database.types";
import { validateDatabaseConnection } from "@/utils/database.validation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

export const useDatabaseConnections = () => {
    const { user } = useAuth();
    const userId = user?.id || null;

    const [selectedDbType, setSelectedDbType] = useState<DatabaseType>("mongodb");
    const [registeredDatabases, setRegisteredDatabases] = useState<RegisteredDatabase[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [isRegistering, setIsRegistering] = useState(false);
    const [isUpdating, setIsUpdating] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [isTestingConnection, setIsTestingConnection] = useState(false);
    const [connectionStatus, setConnectionStatus] = useState<"success" | "failed" | null>(null);
    const [tableNames, setTableNames] = useState<string[]>([]);
    const [allDatabases, setAllDatabases] = useState<RegisteredDatabase[]>([]);
    const [isFetchingAll, setIsFetchingAll] = useState(false);
    const fetchRegisteredDatabases = useCallback(async () => {
        try {
            setIsLoading(true);
            const data = await databaseService.fetchDatabases(userId, selectedDbType);

            if (data.status) {
                const transformedDatabases: RegisteredDatabase[] = (data.databases || []).map(
                    (db: any, index: number) => ({
                        id: db.credentials.database_name + index,
                        db_type: data.db_type,
                        name: db.credentials.name || "",
                        host_name: db.credentials.host_name || db.credentials.mongo_host,
                        port: db.credentials.port
                            ? Number(db.credentials.port)
                            : DB_TYPES.find((db) => db.id === data.db_type)?.defaultPort,
                        database_name: db.credentials.database_name,
                        username: db.credentials.username || db.credentials.mongo_username,
                        password: db.credentials.password || db.credentials.mongo_password || "",
                        tables: db.tables || [],
                        currency: db.currency || "",
                        custom_prompt: db.credentials.custom_prompt || "",
                        predefined_questions: db.predefined_questions || null,
                        created_at: new Date().toISOString(),
                    })
                );
                setRegisteredDatabases(transformedDatabases);
            } else {
                setRegisteredDatabases([]);
                if (data.databases && data.databases.length > 0) {
                    toast.error(data.error || "Failed to fetch registered databases");
                }
            }
        } catch (error: any) {
            console.error("Error fetching registered databases:", error);
            setRegisteredDatabases([]);
            toast.error("Failed to fetch registered databases");
        } finally {
            setIsLoading(false);
        }
    }, [userId, selectedDbType]);

    const fetchAllDatabases = useCallback(async () => {
        try {
            setIsFetchingAll(true);
            const allPromises = DB_TYPES.map(async (type) => {
                const data = await databaseService.fetchDatabases(userId, type.id);
                if (data.status) {
                    return (data.databases || []).map((db: any, index: number) => ({
                        id: db.credentials.database_name + index + type.id,
                        db_type: data.db_type,
                        name: db.credentials.name || "",
                        host_name: db.credentials.host_name || db.credentials.mongo_host,
                        port: db.credentials.port
                            ? Number(db.credentials.port)
                            : DB_TYPES.find((d) => d.id === data.db_type)?.defaultPort,
                        database_name: db.credentials.database_name,
                        username: db.credentials.username || db.credentials.mongo_username,
                        password: db.credentials.password || db.credentials.mongo_password || "",
                        tables: db.tables || [],
                        currency: db.currency || "",
                        custom_prompt: db.credentials.custom_prompt || "",
                        predefined_questions: db.predefined_questions || null,
                        created_at: new Date().toISOString(),
                    }));
                }
                return [];
            });

            const results = await Promise.all(allPromises);
            setAllDatabases(results.flat());
        } catch (error) {
            console.error("Error fetching all databases:", error);
        } finally {
            setIsFetchingAll(false);
        }
    }, [userId]);

    useEffect(() => {
        fetchRegisteredDatabases();
    }, [fetchRegisteredDatabases]);

    useEffect(() => {
        fetchAllDatabases();
    }, [fetchAllDatabases]);

    const handleTestConnection = async (details: ConnectionDetails) => {
        const { success, errors, data } = validateDatabaseConnection(details);
        if (!success) {
            toast.error("Please fix the validation errors");
            return { success: false, errors };
        }

        setIsTestingConnection(true);
        setConnectionStatus(null);

        try {
            const dataResponse = await databaseService.testConnection(userId, selectedDbType, data as ConnectionDetails);
            if (dataResponse.status) {
                const newTables = dataResponse.tables_names || [];
                setConnectionStatus("success");
                setTableNames(newTables);
                toast.success("Database connection successful!");
                return { success: true, tableNames: newTables };
            } else {
                setConnectionStatus("failed");
                toast.error(dataResponse.error || "Failed to connect to database.");
                return { success: false, error: dataResponse.error };
            }
        } catch (error: any) {
            setConnectionStatus("failed");
            const errorMsg = error.response?.data?.error || "Connection test failed. Please try again.";
            toast.error(errorMsg);
            return { success: false, error: errorMsg };
        } finally {
            setIsTestingConnection(false);
        }
    };

    const handleRegisterDatabase = async (
        details: ConnectionDetails,
        selectedTables: string[],
        predefinedQuestions: PredefinedQuestions,
        customPrompt?: string
    ) => {
        if (!selectedTables.length) {
            toast.error("Please select at least one table to register.");
            return { success: false };
        }

        const { success, errors, data } = validateDatabaseConnection(details);
        if (!success) {
            toast.error("Please fix the validation errors");
            return { success: false, errors };
        }

        setIsRegistering(true);
        try {
            const dataResponse = await databaseService.registerDatabase(
                userId,
                selectedDbType,
                data as ConnectionDetails,
                selectedTables,
                predefinedQuestions,
                customPrompt
            );

            if (dataResponse.status) {
                toast.success("Database connection registered successfully!");
                fetchRegisteredDatabases();
                return { success: true };
            } else {
                toast.error(dataResponse.error || "Failed to register database.");
                return { success: false, error: dataResponse.error };
            }
        } catch (error: any) {
            const errorMsg = error.response?.data?.error || "Failed to register database. Please try again.";
            toast.error(errorMsg);
            return { success: false, error: errorMsg };
        } finally {
            setIsRegistering(false);
        }
    };

    const handleUpdateDatabase = async (
        dbType: DatabaseType,
        details: ConnectionDetails,
        selectedTables: string[],
        predefinedQuestions: PredefinedQuestions,
        customPrompt?: string
    ) => {
        if (!selectedTables.length) {
            toast.error("Please select at least one table to update.");
            return { success: false };
        }

        const { success, errors, data } = validateDatabaseConnection(details, true);
        if (!success) {
            toast.error("Please fix the validation errors");
            return { success: false, errors };
        }

        setIsUpdating(true);
        try {
            const dataResponse = await databaseService.updateDatabase(
                userId,
                dbType,
                data as ConnectionDetails,
                selectedTables,
                predefinedQuestions,
                customPrompt
            );

            if (dataResponse.status) {
                toast.success("Database updated successfully!");
                fetchRegisteredDatabases();
                return { success: true };
            } else {
                toast.error(dataResponse.error || "Failed to update database.");
                return { success: false, error: dataResponse.error };
            }
        } catch (error: any) {
            const errorMsg = error.response?.data?.error || "Failed to update database. Please try again.";
            toast.error(errorMsg);
            return { success: false, error: errorMsg };
        } finally {
            setIsUpdating(false);
        }
    };

    const handleDeleteDatabase = async (database: RegisteredDatabase) => {
        setIsDeleting(true);
        try {
            const data = await databaseService.deleteDatabase(userId, database.db_type, database.database_name);

            if (data.status) {
                toast.success("Database deleted successfully!");
                try {
                    const selResp = await databaseService.getSelectedDatabase();
                    const sel = selResp.selected;
                    if (sel && sel.db_type === database.db_type && sel.database_name === database.database_name) {
                        await databaseService.deselectDatabase();
                    }
                } catch (e) {
                    console.error("Error checking selected database:", e);
                }

                fetchRegisteredDatabases();
                return { success: true };
            } else {
                toast.error(data.error || "Failed to delete database.");
                return { success: false, error: data.error };
            }
        } catch (error: any) {
            const errorMsg = error.response?.data?.error || "Failed to delete database. Please try again.";
            toast.error(errorMsg);
            return { success: false, error: errorMsg };
        } finally {
            setIsDeleting(false);
        }
    };

    return {
        selectedDbType,
        setSelectedDbType,
        registeredDatabases,
        isLoading,
        isRegistering,
        isUpdating,
        isDeleting,
        isTestingConnection,
        connectionStatus,
        setConnectionStatus,
        tableNames,
        setTableNames,
        handleTestConnection,
        handleRegisterDatabase,
        handleUpdateDatabase,
        handleDeleteDatabase,
        fetchRegisteredDatabases,
        allDatabases,
        isFetchingAll,
        fetchAllDatabases,
    };
};