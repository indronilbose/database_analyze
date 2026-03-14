import React, { useState, useEffect, useRef } from "react";
import { ChevronDown, X } from "lucide-react";

interface MultiSelectProps {
    options: string[];
    selected: string[];
    onChange: (selected: string[]) => void;
    placeholder?: string;
    disabled?: boolean;
}

const MultiSelect: React.FC<MultiSelectProps> = ({
    options,
    selected,
    onChange,
    placeholder = "Select tables",
    disabled = false,
}) => {
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    const toggleOption = (option: string) => {
        const newSelected = selected.includes(option)
            ? selected.filter((item) => item !== option)
            : [...selected, option];
        onChange(newSelected);
    };

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };

        if (isOpen) {
            document.addEventListener("mousedown", handleClickOutside);
        }

        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [isOpen]);

    return (
        <div className="relative" ref={dropdownRef}>
            <div
                className={`w-full p-2 border rounded-md flex items-center justify-between transition-colors ${disabled ? "bg-gray-50 dark:bg-gray-800 cursor-not-allowed border-gray-300 dark:border-gray-600 opacity-60" : "bg-white dark:bg-gray-800 cursor-pointer border-gray-300 dark:border-gray-600 hover:border-blue-400"}`}
                onClick={() => !disabled && setIsOpen(!isOpen)}
            >
                <div className="flex-1 flex flex-wrap gap-1">
                    {selected.length > 0 ? (
                        selected.map((table) => (
                            <span
                                key={table}
                                className="inline-flex items-center px-2 py-1 rounded-full text-sm bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200"
                            >
                                {table}
                                <X
                                    className={`ml-1 w-4 h-4 ${disabled ? "cursor-not-allowed" : "cursor-pointer"}`}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        if (!disabled) toggleOption(table);
                                    }}
                                />
                            </span>
                        ))
                    ) : (
                        <span className="text-gray-500">{placeholder}</span>
                    )}
                </div>
                <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? "rotate-180" : ""}`} />
            </div>
            {isOpen && (
                <div className="absolute z-50 w-full mt-1 bg-white dark:bg-gray-800 border-2 border-gray-300 dark:border-gray-600 rounded-md shadow-xl max-h-60 overflow-auto">
                    {options.length > 0 && (
                        <label className="flex items-center p-2 border-b hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer font-medium sticky top-0 bg-white dark:bg-gray-800 z-10 transition-colors">
                            <input
                                type="checkbox"
                                checked={options.length > 0 && selected.length === options.length}
                                onChange={() => {
                                    if (selected.length === options.length) {
                                        onChange([]);
                                    } else {
                                        onChange([...options]);
                                    }
                                }}
                                className="w-4 h-4 mr-2 accent-blue-600"
                            />
                            Select All ({options.length})
                        </label>
                    )}
                    {options.length > 0 ? (
                        options.map((option) => (
                            <label
                                key={option}
                                className="flex items-center p-2 hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer transition-colors"
                            >
                                <input
                                    type="checkbox"
                                    checked={selected.includes(option)}
                                    onChange={() => toggleOption(option)}
                                    className="w-4 h-4 mr-2 accent-blue-600"
                                />
                                {option}
                            </label>
                        ))
                    ) : (
                        <div className="p-2 text-gray-500">No tables available</div>
                    )}
                </div>
            )}
        </div>
    );
};

export default MultiSelect;
