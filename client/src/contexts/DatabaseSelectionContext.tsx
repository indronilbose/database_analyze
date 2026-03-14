import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { axiosInstance, useAuth } from './AuthContext';

type DatabaseType = "mysql" | "postgres" | "mongodb" | "mssql" | "mariadb";

export interface RegisteredDatabase {
    pk_id: number;
    db_type: DatabaseType;
    host_name?: string;
    database_name: string;
    username?: string;
    mongo_url?: string;
    tables: string[];
    created_at: string;
}

interface DatabaseSelectionContextType {
    selectedDatabases: RegisteredDatabase[];
    allDatabases: RegisteredDatabase[];
    isLoadingDatabases: boolean;
    isLoadingSelection: boolean;

    fetchAllDatabases: () => Promise<void>;
    fetchSelectedDatabases: () => Promise<void>;
    selectDatabase: (database: RegisteredDatabase) => void;
    deselectDatabase: (pkId: number) => void;
    clearSelection: () => void;
    syncSelection: (databases: RegisteredDatabase[]) => Promise<void>;
}

const DatabaseSelectionContext = createContext<DatabaseSelectionContextType | undefined>(undefined);

const DB_TYPES: DatabaseType[] = ["mysql", "postgres", "mongodb", "mssql", "mariadb"];
const API_URL = import.meta.env.VITE_API_AUTH_URL;

export const DatabaseSelectionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const { user } = useAuth();
    const [selectedDatabases, setSelectedDatabases] = useState<RegisteredDatabase[]>([]);
    const [allDatabases, setAllDatabases] = useState<RegisteredDatabase[]>([]);
    const [isLoadingDatabases, setIsLoadingDatabases] = useState(false);
    const [isLoadingSelection, setIsLoadingSelection] = useState(false);
    const hasInitialized = useRef(false);

    const fetchAllDatabases = useCallback(async () => {
        if (!user?.id) return;

        setIsLoadingDatabases(true);
        const allDbData: RegisteredDatabase[] = [];

        try {
            for (const dbType of DB_TYPES) {
                try {
                    const payload = {
                        user_id: user.id,
                        db_type: dbType,
                    };

                    const response = await axiosInstance.post(`${API_URL}/db/all_list`, payload);

                    if (response.data.status && response.data.databases) {
                        const transformedDatabases: RegisteredDatabase[] = response.data.databases.map((db: any) => ({
                            pk_id: db.pk_id,
                            db_type: dbType,
                            host_name: db.credentials?.host || "",
                            database_name: db.credentials?.database_name || "",
                            username: db.credentials?.username || "",
                            mongo_url: db.credentials?.mongo_url || "",
                            tables: db.tables || [],
                            created_at: new Date().toISOString(),
                        }));

                        allDbData.push(...transformedDatabases);
                    }
                } catch (error) {
                    console.error(`Error fetching ${dbType} databases:`, error);
                }
            }

            setAllDatabases(allDbData);
        } catch (error) {
            console.error("Error fetching databases:", error);
        } finally {
            setIsLoadingDatabases(false);
        }
    }, [user?.id]);

    const fetchSelectedDatabases = useCallback(async () => {
        if (!user?.id) return;

        setIsLoadingSelection(true);
        try {
            const response = await axiosInstance.get(`${API_URL}/db/selected`);

            if (response.data.status && response.data.selected) {
                const db = response.data.selected;
                const transformed: RegisteredDatabase = {
                    pk_id: db.id || db.pk_id, // Handle both id and pk_id from backend
                    db_type: db.db_type,
                    host_name: db.host || db.host_name || "",
                    database_name: db.database_name || "",
                    username: db.username || "",
                    mongo_url: db.mongo_url || "",
                    tables: db.tables || [],
                    created_at: db.created_at || db.selected_at || new Date().toISOString(),
                };

                setSelectedDatabases([transformed]);
            } else {
                setSelectedDatabases([]);
            }
        } catch (error) {
            console.error("Error fetching selected databases:", error);
            setSelectedDatabases([]);
        } finally {
            setIsLoadingSelection(false);
        }
    }, [user?.id]);

    const syncSelection = useCallback(async (databases: RegisteredDatabase[]) => {
        if (!user?.id) return;

        try {
            if (databases.length > 0) {
                const db = databases[0];
                const payload = {
                    pk_id: db.pk_id,
                    db_type: db.db_type,
                    database_name: db.database_name
                };
                await axiosInstance.post(`${API_URL}/db/selected`, payload);
            } else {
                await axiosInstance.post(`${API_URL}/db/deselect`);
            }
        } catch (error) {
            console.error("Error syncing selection to backend:", error);
        }
    }, [user?.id]);

    const selectDatabase = useCallback((database: RegisteredDatabase) => {
        const next = [database];
        setSelectedDatabases(next);
        syncSelection(next);
    }, [syncSelection]);
    const deselectDatabase = useCallback((pkId: number) => {
        setSelectedDatabases(prev => {
            const next = prev.filter(d => d.pk_id !== pkId);
            syncSelection(next);

            return next;
        });
    }, [syncSelection]);

    const clearSelection = useCallback(() => {
        setSelectedDatabases([]);
        syncSelection([]);
    }, [syncSelection]);

    useEffect(() => {
        if (user?.id && !hasInitialized.current) {
            hasInitialized.current = true;
            fetchSelectedDatabases();
        }

        if (!user?.id) {
            hasInitialized.current = false;
            setSelectedDatabases([]);
            setAllDatabases([]);
        }
    }, [user?.id, fetchSelectedDatabases]);

    const value: DatabaseSelectionContextType = {
        selectedDatabases,
        allDatabases,
        isLoadingDatabases,
        isLoadingSelection,
        fetchAllDatabases,
        fetchSelectedDatabases,
        selectDatabase,
        deselectDatabase,
        clearSelection,
        syncSelection,
    };

    return (
        <DatabaseSelectionContext.Provider value={value}>
            {children}
        </DatabaseSelectionContext.Provider>
    );
};

export const useDatabaseSelection = () => {
    const context = useContext(DatabaseSelectionContext);
    if (!context) {
        throw new Error('useDatabaseSelection must be used within a DatabaseSelectionProvider');
    }
    return context;
};

export type { DatabaseType, DatabaseSelectionContextType };