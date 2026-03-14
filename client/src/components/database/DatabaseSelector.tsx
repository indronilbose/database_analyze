import { dbTypeNames } from "@/components/modals/DatabaseSelectionModal";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/use-toast";
import { useDatabaseSelection } from "@/contexts/DatabaseSelectionContext";
import { cn } from "@/lib/utils";
import { Database, Trash2, X } from "lucide-react";
import React from 'react';

interface DatabaseSelectorProps {
    isDark: boolean;
}

export const DatabaseSelector: React.FC<DatabaseSelectorProps> = ({ isDark }) => {
    const {
        selectedDatabases,
        deselectDatabase,
        clearSelection
    } = useDatabaseSelection();

    const [isExpanded, setIsExpanded] = React.useState(false);

    const { toast } = useToast();

    if (selectedDatabases.length === 0) {
        return (
            <div className={cn(
                "flex items-center gap-2.5 py-1",
                isDark ? "text-gray-500" : "text-gray-400"
            )}>
                <div className="w-1.5 h-1.5 bg-gray-400/50 rounded-full"></div>
                <Database className="w-4 h-4 opacity-70" />
                <span className="font-medium text-[13px] tracking-tight">No database connected</span>
            </div>
        );
    }

    const getBadgeStyles = (type: string) => {
        const baseStyles = "px-3 py-0.5 pr-8 h-6 rounded-full text-[11px] font-semibold border transition-all duration-200 group relative flex-shrink-0";

        switch (type.toLowerCase()) {
            case 'mongodb':
                return cn(baseStyles, "bg-green-50 text-green-700 border-green-200 hover:border-green-400 hover:bg-green-100 dark:bg-green-900/20 dark:text-green-300 dark:border-green-800/50 dark:hover:border-green-600");
            case 'postgres':
                return cn(baseStyles, "bg-indigo-50 text-indigo-700 border-indigo-200 hover:border-indigo-400 hover:bg-indigo-100 dark:bg-indigo-900/20 dark:text-indigo-300 dark:border-indigo-800/50 dark:hover:border-indigo-600");
            case 'mysql':
                return cn(baseStyles, "bg-orange-50 text-orange-700 border-orange-200 hover:border-orange-400 hover:bg-orange-100 dark:bg-orange-900/20 dark:text-orange-300 dark:border-orange-800/50 dark:hover:border-orange-600");
            case 'mssql':
                return cn(baseStyles, "bg-red-50 text-red-700 border-red-200 hover:border-red-400 hover:bg-red-100 dark:bg-red-900/20 dark:text-red-300 dark:border-red-800/50 dark:hover:border-red-600");
            case 'mariadb':
                return cn(baseStyles, "bg-purple-50 text-purple-700 border-purple-200 hover:border-purple-400 hover:bg-purple-100 dark:bg-purple-900/20 dark:text-purple-300 dark:border-purple-800/50 dark:hover:border-purple-600");
            default:
                return cn(baseStyles, "bg-gray-50 text-gray-700 border-gray-200 hover:border-gray-400 hover:bg-gray-100 dark:bg-gray-900/20 dark:text-gray-300 dark:border-gray-800/50 dark:hover:border-gray-600");
        }
    };

    return (
        <div className="w-full max-w-full flex items-center justify-between gap-4 py-0 overflow-hidden select-none">
            <div className="flex items-center gap-2 flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-shrink-0 px-2 py-0.5 rounded-md bg-black/5 dark:bg-white/5 border border-black/5 dark:border-white/5">
                    <div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(34,197,94,0.6)]"></div>
                    <Database className={cn("w-3.5 h-3.5", isDark ? "text-blue-400" : "text-blue-600")} />
                    <span className={cn("font-semibold text-[12px] tracking-tight whitespace-nowrap hidden sm:inline", isDark ? "text-white/80" : "text-gray-700")}>
                        Database:
                    </span>
                </div>
                <div className="flex-1 min-w-0 relative">
                    <div className="flex items-center gap-2 py-0.5">
                        {selectedDatabases.length > 0 && (() => {
                            const db = selectedDatabases[0];
                            return (
                                <Badge
                                    key={db.pk_id}
                                    variant="outline"
                                    className={cn(
                                        getBadgeStyles(db.db_type),
                                        "flex border-dashed hover:border-solid transition-all"
                                    )}
                                >
                                    <span className="truncate max-w-[120px] sm:max-w-[200px] tracking-tight pointer-events-none text-[10px] uppercase">
                                        {db.database_name} <span className="opacity-60 font-medium">({dbTypeNames[db.db_type]})</span>
                                    </span>
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            deselectDatabase(db.pk_id);
                                        }}
                                        className="absolute right-1 top-1/2 -translate-y-1/2 p-1 rounded-full opacity-60 group-hover:opacity-100 transition-all hover:bg-black/10 dark:hover:bg-white/10"
                                        title={`Remove ${db.database_name}`}
                                    >
                                        <X size={10} strokeWidth={3} />
                                    </button>
                                </Badge>
                            );
                        })()}
                    </div>
                </div>
            </div>

            <button
                onClick={() => {
                    clearSelection();
                    toast({ title: "Databases disconnected" });
                }}
                className="flex-shrink-0 flex items-center gap-1.5 text-[10px] uppercase font-bold text-red-500/70 hover:text-red-600 transition-all py-1 px-2.5 rounded-md hover:bg-red-50 dark:hover:bg-red-900/10 group active:scale-95 whitespace-nowrap border border-transparent hover:border-red-200 dark:hover:border-red-800/30"
            >
                <Trash2 size={12} className="group-hover:rotate-12 transition-transform" />
                <span className="hidden sm:inline">Clear Selection</span>
                <span className="sm:hidden">Clear</span>
            </button>

            <style>{`
                .no-scrollbar::-webkit-scrollbar {
                    display: none;
                }
                .no-scrollbar {
                    -ms-overflow-style: none;
                    scrollbar-width: none;
                    -webkit-overflow-scrolling: touch;
                }
            `}</style>
        </div>
    );
};

export default DatabaseSelector;