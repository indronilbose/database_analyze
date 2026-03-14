import { RegisteredDatabase, useDatabaseSelection } from "@/contexts/DatabaseSelectionContext";
import { Database, X } from "lucide-react";
import React, { useEffect } from "react";

interface DatabaseSelectionModalProps {
    isOpen: boolean;
    onClose: () => void;
    isDark: boolean;
    onSelect?: (database: RegisteredDatabase) => void;
}

export const dbTypeColors: Record<string, string> = {
    mysql: "bg-orange-500",
    postgres: "bg-blue-600",
    mongodb: "bg-green-600",
    mssql: "bg-red-600",
    mariadb: "bg-purple-600",
};

export const dbTypeNames: Record<string, string> = {
    mysql: "MySQL",
    postgres: "PostgreSQL",
    mongodb: "MongoDB",
    mssql: "MS SQL",
    mariadb: "MariaDB",
};

export const DatabaseSelectionModal: React.FC<DatabaseSelectionModalProps> = ({
    isOpen,
    onClose,
    isDark,
    onSelect,
}) => {
    const {
        selectedDatabases,
        allDatabases,
        isLoadingDatabases,
        fetchAllDatabases,
        selectDatabase,
    } = useDatabaseSelection();

    useEffect(() => {
        if (isOpen) {
            fetchAllDatabases();
        }
    }, [isOpen, fetchAllDatabases]);

    if (!isOpen) return null;

    const handleDatabaseToggle = (database: RegisteredDatabase) => {
        selectDatabase(database);
        if (onSelect) {
            onSelect(database);
        }
        onClose();
    };

    return (
        <div
            className={`fixed inset-0 ${isDark ? "bg-black/80" : "bg-black/20"
                } backdrop-blur-sm flex items-center justify-center z-50 animate-fade-in px-4`}
            onClick={onClose}
        >
            <div
                className={`${isDark ? "bg-gray-900/95 border-gray-700/50" : "bg-white/95 border-gray-200/50"
                    } backdrop-blur-xl rounded-2xl p-8 w-full max-w-3xl sm:h-[550px] h-[80vh] flex flex-col shadow-2xl border overflow-hidden`}
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex justify-between items-center mb-8 flex-shrink-0">
                    <div>
                        <h3 className={`text-2xl font-bold ${isDark ? "text-white" : "text-gray-900"}`}>
                            Select Database
                        </h3>
                        <p className={`mt-1 ${isDark ? "text-gray-300" : "text-gray-600"}`}>
                            Choose a database to connect and start analyzing your data
                        </p>
                    </div>
                    <button
                        onClick={onClose}
                        className={`p-3 rounded-xl transition-colors group ${isDark ? "hover:bg-gray-700 text-white" : "hover:bg-gray-100 text-gray-700"
                            }`}
                    >
                        <X className="w-6 h-6 group-hover:scale-110 transition-transform" />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto pr-1 scrollable-content">
                    {isLoadingDatabases ? (
                        <div className="h-full flex flex-col items-center justify-center py-12 gap-4">
                            <div className="relative">
                                <div className="w-12 h-12 border-4 border-blue-500/20 border-t-blue-500 rounded-full animate-spin"></div>
                                <div className="absolute inset-0 w-12 h-12 border-4 border-transparent border-b-indigo-500 rounded-full animate-spin [animation-duration:1.5s]"></div>
                            </div>
                            <p className={`text-xs font-medium animate-pulse ${isDark ? "text-gray-400" : "text-gray-500"}`}>
                                Loading databases...
                            </p>
                        </div>
                    ) : allDatabases.length > 0 ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-1">
                            {allDatabases.map((database) => (
                                <div
                                    key={database.pk_id}
                                    className={`group border rounded-2xl p-6 cursor-pointer transition-all duration-300 hover:shadow-lg hover:scale-[1.02] ${isDark
                                        ? `border-gray-700/50 hover:bg-gray-800/50 ${selectedDatabases.some((d) => d.pk_id === database.pk_id)
                                            ? "border-green-500"
                                            : ""
                                        }`
                                        : `border-gray-200/50 hover:bg-gray-50/50 ${selectedDatabases.some((d) => d.pk_id === database.pk_id)
                                            ? "border-green-500"
                                            : ""
                                        }`
                                        }`}
                                    onClick={() => handleDatabaseToggle(database)}
                                >
                                    <div className="flex items-start gap-4">
                                        <div
                                            className={`w-12 h-12 rounded-2xl ${dbTypeColors[database.db_type]
                                                } flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform`}
                                        >
                                            <Database className="w-6 h-6 text-white" />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-3 mb-2">
                                                <h4
                                                    className={`font-bold text-lg truncate ${isDark ? "text-white" : "text-gray-900"
                                                        }`}
                                                >
                                                    {database.database_name}
                                                </h4>
                                                <span
                                                    className={`text-xs px-3 py-1 rounded-full font-medium ${isDark
                                                        ? "bg-gradient-to-r from-blue-900/30 to-purple-900/30 text-blue-200"
                                                        : "bg-gradient-to-r from-blue-100/50 to-purple-100/50 text-blue-700 border border-blue-200/50"
                                                        }`}
                                                >
                                                    {dbTypeNames[database.db_type]}
                                                </span>
                                            </div>
                                            {database.db_type !== "mongodb" ? (
                                                <p className={`text-sm mb-3 ${isDark ? "text-gray-300" : "text-gray-600"}`}>
                                                    {database.host_name} • {database.username}
                                                </p>
                                            ) : (
                                                <p className={`text-sm mb-3 ${isDark ? "text-gray-300" : "text-gray-600"}`}>
                                                    MongoDB Connection
                                                </p>
                                            )}
                                            <div className="flex flex-wrap gap-2">
                                                {database.tables.slice(0, 4).map((table) => (
                                                    <span
                                                        key={table}
                                                        className={`inline-flex items-center px-3 py-1 rounded-full text-xs border ${isDark
                                                            ? "bg-gradient-to-r from-blue-900/20 to-purple-900/20 text-blue-300 border-blue-700/50"
                                                            : "bg-gradient-to-r from-blue-50 to-purple-50 text-blue-700 border-blue-200/50"
                                                            }`}
                                                    >
                                                        {table}
                                                    </span>
                                                ))}
                                                {database.tables.length > 4 && (
                                                    <span
                                                        className={`inline-flex items-center px-3 py-1 rounded-full text-xs ${isDark ? "bg-gray-700 text-gray-300" : "bg-gray-200 text-gray-600"
                                                            }`}
                                                    >
                                                        +{database.tables.length - 4} more
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="text-center py-12">
                            <div
                                className={`w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4 ${isDark ? "bg-gray-700" : "bg-gray-100"
                                    }`}
                            >
                                <Database className={`w-8 h-8 ${isDark ? "text-gray-400" : "text-gray-500"}`} />
                            </div>
                            <h4
                                className={`text-lg font-semibold mb-2 ${isDark ? "text-white" : "text-gray-900"}`}
                            >
                                No databases found
                            </h4>
                            <p className={`mb-6 ${isDark ? "text-gray-300" : "text-gray-600"}`}>
                                Please register a database first to start analyzing your data.
                            </p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default DatabaseSelectionModal;