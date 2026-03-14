export type DatabaseType = "mysql" | "postgres" | "mongodb" | "mssql" | "mariadb";

export interface ConnectionDetails {
    name: string;
    host: string;
    port: number | undefined;
    database: string;
    username: string;
    password: string;
    currency?: string;
}

export interface PredefinedQuestions {
    talksight: { question: string }[];
    dashboard: { question: string }[];
}

export interface RegisteredDatabase {
    id: string;
    db_type: DatabaseType;
    name?: string;
    host_name?: string;
    port?: number;
    database_name: string;
    username?: string;
    password?: string;
    tables: string[];
    custom_prompt?: string;
    predefined_questions?: PredefinedQuestions | null;
    currency?: string;
    created_at: string;
}

export interface FormErrorsDatabase {
    name?: string;
    host?: string;
    port?: string;
    database?: string;
    username?: string;
    password?: string;
}

export interface DbTypeInfo {
    id: DatabaseType;
    name: string;
    defaultPort: number;
    color: string;
}

export const DB_TYPES: DbTypeInfo[] = [
    { id: "mysql", name: "MySQL", defaultPort: 3306, color: "bg-orange-500" },
    { id: "postgres", name: "PostgreSQL", defaultPort: 5432, color: "bg-blue-600" },
    { id: "mongodb", name: "MongoDB", defaultPort: 27017, color: "bg-green-600" },
    { id: "mssql", name: "MS SQL", defaultPort: 1433, color: "bg-red-600" },
    { id: "mariadb", name: "MariaDB", defaultPort: 3306, color: "bg-purple-600" },
];