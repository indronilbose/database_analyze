import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { RegisteredDatabase } from "@/types/database.types";
import { Database, Edit, Loader2, Trash2 } from "lucide-react";
import React from "react";

interface MasterDatabaseListProps {
    databases: RegisteredDatabase[];
    isLoading: boolean;
    onEdit: (db: RegisteredDatabase) => void;
    onDelete: (db: RegisteredDatabase) => void;
}

const MasterDatabaseList: React.FC<MasterDatabaseListProps> = ({
    databases,
    isLoading,
    onEdit,
    onDelete,
}) => {
    const DatabaseBadge = ({ type }: { type: string }) => {
        return (
            <Badge
                variant="outline"
                className={cn(
                    "px-2 py-0.5 rounded-full text-[10px] font-medium border capitalize",
                    type === 'mongodb' && "bg-green-100 text-green-800 border-green-200 dark:bg-green-900/30 dark:text-green-300 dark:border-green-800",
                    type === 'postgres' && "bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-900/30 dark:text-indigo-300 dark:border-indigo-800",
                    type === 'mysql' && "bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-900/30 dark:text-orange-300 dark:border-orange-800",
                    type === 'mssql' && "bg-red-100 text-red-800 border-red-200 dark:bg-red-900/30 dark:text-red-300 dark:border-red-800",
                    type === 'mariadb' && "bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-900/30 dark:text-purple-300 dark:border-purple-800",
                    !['mongodb', 'postgres', 'mysql', 'mssql', 'mariadb'].includes(type) && "bg-gray-100 text-gray-800 border-gray-200 dark:bg-gray-900/30 dark:text-gray-300 dark:border-gray-800"
                )}
            >
                {type}
            </Badge>
        );
    };

    if (isLoading && databases.length === 0) {
        return (
            <div className="flex justify-center items-center py-12">
                <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
                <span className="ml-3 text-base text-gray-500 italic">Fetching all connections...</span>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                    <Database className="w-4 h-4 text-blue-500" />
                    <h3 className="text-base font-semibold text-gray-700 dark:text-gray-200">Registered Databases</h3>
                    <span className="text-xs text-gray-500 bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded-full">
                        {databases.length}
                    </span>
                </div>
            </div>

            {databases.length === 0 ? (
                <div className="text-center py-12 border-2 border-dashed border-gray-200 dark:border-gray-800 rounded-xl">
                    <Database className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                    <p className="text-gray-500 text-base">No databases registered yet.</p>
                    <p className="text-xs text-gray-400">Click the Add Database button to add your first connection.</p>
                </div>
            ) : (
                <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-gray-800 shadow-sm">
                    <table className="w-full text-left border-collapse">
                        <thead className="bg-gray-50/50 dark:bg-gray-900/50 backdrop-blur-sm">
                            <tr>
                                <th className="px-4 py-2.5 text-[10px] font-semibold text-gray-500 uppercase tracking-wider">Connection Name</th>
                                <th className="px-4 py-2.5 text-[10px] font-semibold text-gray-500 uppercase tracking-wider">Type</th>
                                <th className="px-4 py-2.5 text-[10px] font-semibold text-gray-500 uppercase tracking-wider">Host & DB</th>
                                <th className="px-4 py-2.5 text-[10px] font-semibold text-gray-500 uppercase tracking-wider">Username</th>
                                <th className="px-4 py-2.5 text-[10px] font-semibold text-gray-500 uppercase tracking-wider text-center">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-gray-800 bg-white dark:bg-gray-900">
                            {databases.map((db) => (
                                <tr key={db.id} className="hover:bg-blue-50/30 dark:hover:bg-blue-900/10 transition-colors group">
                                    <td className="px-4 py-2.5 whitespace-nowrap">
                                        <div className="flex flex-col">
                                            <span className="text-sm font-medium text-gray-900 dark:text-white group-hover:text-blue-600 transition-colors">
                                                {db.name || "Unnamed Connection"}
                                            </span>
                                            <span className="text-[11px] text-gray-400 font-mono mt-0.5">{db.database_name}</span>
                                        </div>
                                    </td>
                                    <td className="px-4 py-2.5 whitespace-nowrap">
                                        <DatabaseBadge type={db.db_type} />
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <div className="flex flex-col">
                                            <span className="text-xs text-gray-600 dark:text-gray-300 font-medium">{db.host_name}</span>
                                            <span className="text-[10px] text-gray-400">Port: {db.port || "Default"}</span>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <span className="text-xs text-gray-600 dark:text-gray-400 italic">
                                            {db.username || "N/A"}
                                        </span>
                                    </td>
                                    <td className="px-4 py-2.5 whitespace-nowrap text-center">
                                        <div className="flex justify-center gap-2">
                                            <Button
                                                size="sm"
                                                variant="ghost"
                                                onClick={() => onEdit(db)}
                                                className="h-8 w-8 p-0 hover:bg-blue-100 hover:text-blue-600 dark:hover:bg-blue-900/30"
                                                title="Edit Connection"
                                            >
                                                <Edit className="w-4 h-4" />
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="ghost"
                                                onClick={() => onDelete(db)}
                                                className="h-8 w-8 p-0 hover:bg-red-100 hover:text-red-600 dark:hover:bg-red-900/30"
                                                title="Delete Connection"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </Button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
};

export default MasterDatabaseList;