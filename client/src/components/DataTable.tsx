import React, { useState } from "react";
import { formatKey } from "@/lib/formatKey";
import { useTheme } from "@/components/ui/themeProvider";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Table2 } from "lucide-react";

interface TransformedData {
    [key: string]: string | number | undefined;
}

interface DataTableProps {
    data: TransformedData[];
    columns?: string[];
}

const DataTable: React.FC<DataTableProps> = ({ data, columns }) => {
    const { theme } = useTheme();
    const isDark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    const [page, setPage] = useState(0);
    const rowsPerPage = 8;

    if (!data || data.length === 0) {
        return (
            <div className={`p-6 text-center ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                <div className={`w-12 h-12 mx-auto mb-3 rounded-lg flex items-center justify-center ${isDark ? 'bg-gray-800/50' : 'bg-gray-100'}`}>
                    <Table2 className={`w-6 h-6 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                </div>
                <p className="text-sm font-medium">No data available</p>
                <p className="text-xs mt-1 opacity-75">There are no records to display at this time.</p>
            </div>
        );
    }

    const cols = columns && columns.length > 0 ? columns : Object.keys(data[0]);
    const startIndex = page * rowsPerPage;
    const endIndex = startIndex + rowsPerPage;
    const paginatedData = data.slice(startIndex, endIndex);
    const totalPages = Math.ceil(data.length / rowsPerPage);

    const formatValue = (value: any) => {
        if (value === null || value === undefined) return '-';
        if (typeof value === 'number') {
            return value.toLocaleString();
        }
        return String(value);
    };

    return (
        <div className={`scrollable-content rounded-lg overflow-hidden border ${isDark ? 'bg-gray-900/50 border-gray-700/50' : 'bg-white border-gray-200'}`}>
            {/* Table Header */}
            {/* <div className={`px-4 py-3 border-b ${isDark ? 'border-gray-700/50 bg-gray-800/30' : 'border-gray-200 bg-gray-50/50'}`}>
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <Table2 className={`w-4 h-4 ${isDark ? 'text-gray-400' : 'text-gray-600'}`} />
                        <h3 className={`text-sm font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                            Data Table
                        </h3>
                    </div>
                    <div className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                        {data.length} records
                    </div>
                </div>
            </div> */}

            {/* Table */}
            <div className="overflow-x-auto">
                <table className="w-full">
                    <thead>
                        <tr className={`${isDark ? 'bg-gray-800/20' : 'bg-gray-50/50'}`}>
                            {cols.map((col, index) => (
                                <th
                                    key={col}
                                    className={`px-3 py-2.5 text-left text-xs font-medium uppercase tracking-wider ${
                                        isDark 
                                            ? 'text-gray-300 border-b border-gray-700/30' 
                                            : 'text-gray-600 border-b border-gray-200/50'
                                    }`}
                                >
                                    {formatKey(col)}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200/30">
                        {paginatedData.map((row, rowIdx) => (
                            <tr 
                                key={rowIdx} 
                                className={`transition-colors duration-150 ${
                                    isDark 
                                        ? 'hover:bg-gray-800/20 border-b border-gray-700/20' 
                                        : 'hover:bg-gray-50/50 border-b border-gray-200/30'
                                }`}
                            >
                                {cols.map((col, colIdx) => (
                                    <td 
                                        key={col} 
                                        className={`px-3 py-2.5 text-xs ${
                                            isDark ? 'text-gray-200' : 'text-gray-900'
                                        } ${colIdx === 0 ? 'font-medium' : ''}`}
                                    >
                                        {typeof row[col] === 'number' ? (
                                            <span className={`font-mono ${
                                                isDark ? 'text-blue-400' : 'text-blue-600'
                                            }`}>
                                                {formatValue(row[col])}
                                            </span>
                                        ) : (
                                            <span className="truncate block max-w-[200px]">{formatValue(row[col])}</span>
                                        )}
                                    </td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Pagination Controls */}
            <div className={`px-4 py-3 border-t ${isDark ? 'border-gray-700/50 bg-gray-800/20' : 'border-gray-200 bg-gray-50/30'}`}>
                <div className="flex items-center justify-between">
                    <div className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                        Showing {startIndex + 1} to {Math.min(endIndex, data.length)} of {data.length}
                    </div>
                    
                    <div className="flex items-center space-x-1">
                        <button
                            onClick={() => setPage(0)}
                            disabled={page === 0}
                            className={`p-1.5 rounded transition-colors ${
                                page === 0
                                    ? isDark 
                                        ? 'bg-gray-800 text-gray-600 cursor-not-allowed' 
                                        : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                                    : isDark
                                        ? 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                                        : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-200'
                            }`}
                        >
                            <ChevronsLeft className="w-3 h-3" />
                        </button>
                        
                        <button
                            onClick={() => setPage(Math.max(0, page - 1))}
                            disabled={page === 0}
                            className={`p-1.5 rounded transition-colors ${
                                page === 0
                                    ? isDark 
                                        ? 'bg-gray-800 text-gray-600 cursor-not-allowed' 
                                        : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                                    : isDark
                                        ? 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                                        : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-200'
                            }`}
                        >
                            <ChevronLeft className="w-3 h-3" />
                        </button>
                        
                        <div className={`px-2 py-1 text-xs font-medium ${
                            isDark ? 'text-gray-300' : 'text-gray-700'
                        }`}>
                            {page + 1} / {totalPages}
                        </div>
                        
                        <button
                            onClick={() => setPage(Math.min(totalPages - 1, page + 1))}
                            disabled={page === totalPages - 1}
                            className={`p-1.5 rounded transition-colors ${
                                page === totalPages - 1
                                    ? isDark 
                                        ? 'bg-gray-800 text-gray-600 cursor-not-allowed' 
                                        : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                                    : isDark
                                        ? 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                                        : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-200'
                            }`}
                        >
                            <ChevronRight className="w-3 h-3" />
                        </button>
                        
                        <button
                            onClick={() => setPage(totalPages - 1)}
                            disabled={page === totalPages - 1}
                            className={`p-1.5 rounded transition-colors ${
                                page === totalPages - 1
                                    ? isDark 
                                        ? 'bg-gray-800 text-gray-600 cursor-not-allowed' 
                                        : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                                    : isDark
                                        ? 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                                        : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-200'
                            }`}
                        >
                            <ChevronsRight className="w-3 h-3" />
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default DataTable;