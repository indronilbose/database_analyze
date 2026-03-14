import { Button } from "@/components/ui/button";
import { DbTypeInfo, RegisteredDatabase } from "@/types/database.types";
import { Database, Edit, Trash2 } from "lucide-react";
import React from "react";

interface RegisteredDatabaseTableProps {
    databases: RegisteredDatabase[];
    dbTypeInfo: DbTypeInfo;
    onEdit: (db: RegisteredDatabase) => void;
    onDelete: (id: string) => void;
}

const RegisteredDatabaseTable: React.FC<RegisteredDatabaseTableProps> = ({
    databases,
    dbTypeInfo,
    onEdit,
    onDelete,
}) => {
    return (
        <div className="space-y-4">
            <div className="flex items-center gap-3">
                <div className={`w-7 h-7 rounded ${dbTypeInfo.color} flex items-center justify-center`}>
                    <Database className="w-3.5 h-3.5 text-white" />
                </div>
                <h4 className="text-base font-semibold">{dbTypeInfo.name}</h4>
                <span className="text-xs text-gray-500">
                    ({databases.length} database{databases.length !== 1 ? "s" : ""})
                </span>
            </div>

            {databases.length === 0 ? (
                <div className="text-center py-6">
                    <p className="text-gray-500 text-base">No records found</p>
                </div>
            ) : (
                <div className="overflow-x-auto">
                    <table className="w-full border border-gray-200 rounded-lg">
                        <thead className="bg-gray-50 dark:bg-gray-800">
                            <tr>
                                <th className="px-4 py-2.5 text-left text-[10px] font-medium text-gray-900 dark:text-white uppercase tracking-wider">Name</th>
                                <th className="px-4 py-2.5 text-left text-[10px] font-medium text-gray-900 dark:text-white uppercase tracking-wider">Database Name</th>
                                <th className="px-4 py-2.5 text-left text-[10px] font-medium text-gray-900 dark:text-white uppercase tracking-wider">Host</th>
                                <th className="px-4 py-2.5 text-left text-[10px] font-medium text-gray-900 dark:text-white uppercase tracking-wider">Port</th>
                                <th className="px-4 py-2.5 text-left text-[10px] font-medium text-gray-900 dark:text-white uppercase tracking-wider">Username</th>
                                <th className="px-4 py-2.5 text-left text-[10px] font-medium text-gray-900 dark:text-white uppercase tracking-wider">Tables</th>
                                <th className="px-4 py-2.5 text-center text-[10px] font-medium text-gray-900 dark:text-white uppercase tracking-wider">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                            {databases.map((db) => (
                                <tr key={db.id} className="hover:bg-gray-50 dark:hover:bg-gray-800">
                                    <td className="px-4 py-2.5 text-xs font-medium">{db.name || "N/A"}</td>
                                    <td className="px-4 py-2.5 text-xs font-medium">{db.database_name}</td>
                                    <td className="px-4 py-2.5 text-xs font-medium">{db.host_name}</td>
                                    <td className="px-4 py-2.5 text-xs font-medium">{db.port ?? "N/A"}</td>
                                    <td className="px-4 py-2.5 text-xs font-medium">{db.username || "N/A"}</td>
                                    <td className="px-4 py-2.5">
                                        <div className="flex flex-wrap gap-1">
                                            {db.tables.slice(0, 3).map((table) => (
                                                <span
                                                    key={table}
                                                    className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200"
                                                >
                                                    {table}
                                                </span>
                                            ))}
                                            {db.tables.length > 3 && (
                                                <span className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300">
                                                    +{db.tables.length - 3} more
                                                </span>
                                            )}
                                        </div>
                                    </td>
                                    <td className="px-4 py-2.5 text-center">
                                        <div className="flex justify-center gap-2">
                                            <Button size="sm" variant="outline" onClick={() => onEdit(db)}>
                                                <Edit className="w-4 h-4" />
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                onClick={() => onDelete(db.id)}
                                                className="text-red-600 hover:text-red-700 hover:border-red-300"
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

export default RegisteredDatabaseTable;