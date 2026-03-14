import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger, } from "@/components/ui/tooltip";
import { ConnectionDetails, DatabaseType, FormErrorsDatabase, PredefinedQuestions } from "@/types/database.types";
import { CheckCircle, ChevronDown, Eye, EyeOff, Info, Loader2, XCircle } from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import MultiSelect from "./MultiSelect";
import QuestionManager from "../QuestionManager";

interface DatabaseFormProps {
    selectedDbType: DatabaseType;
    details: ConnectionDetails;
    errors: FormErrorsDatabase;
    showPasswordState: boolean;
    setShowPasswordState: (show: boolean) => void;
    handleInputChange: (field: keyof ConnectionDetails, value: string) => void;
    connectionStatus: "success" | "failed" | null;
    tableNames: string[];
    selectedTables: string[];
    setSelectedTables: (tables: string[]) => void;
    customPrompt: string;
    setCustomPrompt: (prompt: string) => void;
    predefinedQuestions: PredefinedQuestions;
    setPredefinedQuestions: (questions: PredefinedQuestions) => void;
    isTestingConnection: boolean;
    onTestConnection: () => void;
    onSave: () => void;
    saveButtonText: string;
    isSaving: boolean;
    onCancel?: () => void;
    showCancel?: boolean;
    isEdit?: boolean;
    isDirty?: boolean;
    isCredentialEditMode?: boolean;
    onCredentialEditToggle?: () => void;
    areCredentialsChanged?: boolean;
}

const InfoTooltipContent = (
    <div className="space-y-2">
        <p className="font-semibold text-sm border-b pb-1 mb-2">Suggested Examples:</p>
        <ul className="list-disc pl-4 space-y-1.5">
            <li>Break down the data by status, type, or category.</li>
            <li>Generate a financial dashboard summarizing totals, averages, and distributions of monetary fields.</li>
            <li>Use date and time fields to generate timelines and trend-based visualizations.</li>
            <li>Check for potential duplicate records using identifiers or repeated values.</li>
            <li>Avoid assumptions; infer metrics strictly from existing data types.</li>
        </ul>
    </div>
);

const DatabaseForm: React.FC<DatabaseFormProps> = ({
    selectedDbType,
    details,
    errors,
    showPasswordState,
    setShowPasswordState,
    handleInputChange,
    connectionStatus,
    tableNames,
    selectedTables,
    setSelectedTables,
    customPrompt,
    setCustomPrompt,
    predefinedQuestions,
    setPredefinedQuestions,
    isTestingConnection,
    onTestConnection,
    onSave,
    saveButtonText,
    isSaving,
    onCancel,
    showCancel = false,
    isEdit = false,
    isDirty = false,
    isCredentialEditMode = false,
    onCredentialEditToggle,
    areCredentialsChanged = false,
}) => {
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const [showStatus, setShowStatus] = useState(false);

    useEffect(() => {
        if (connectionStatus) {
            setShowStatus(true);
            if (connectionStatus === "success") {
                const timer = setTimeout(() => {
                    setShowStatus(false);
                }, 3000);
                return () => clearTimeout(timer);
            }
        } else {
            setShowStatus(false);
        }
    }, [connectionStatus]);

    const currencyOptions = [
        { value: "", label: "None" },
        { value: "HKD", label: "HKD (Hong Kong Dollar)" },
        { value: "INR", label: "INR (Indian Rupee)" },
        { value: "USD", label: "USD (US Dollar)" },
        { value: "EUR", label: "EUR (Euro)" },
        { value: "GBP", label: "GBP (British Pound)" },
        { value: "AED", label: "AED (UAE Dirham)" },
    ];

    const selectedCurrencyLabel = currencyOptions.find(opt => opt.value === details.currency)?.label;

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const getPlaceholderText = (field: string) => {
        const placeholders: any = {
            mysql: {
                name: "Enter connection Name",
                host: "localhost or IP address",
                port: "3306",
                database: "Enter MySQL database name",
                username: "Enter MySQL username",
                password: "Enter MySQL password",
            },
            postgres: {
                name: "Enter connection Name",
                host: "localhost or IP address",
                port: "5432",
                database: "Enter PostgreSQL database name",
                username: "Enter PostgreSQL username",
                password: "Enter PostgreSQL password",
            },
            mongodb: {
                name: "Enter connection Name",
                host: "localhost or IP address",
                port: "27017",
                database: "Enter MongoDB database name",
                username: "Enter MongoDB username",
                password: "Enter MongoDB password",
            },
            mssql: {
                name: "Enter connection Name",
                host: "localhost or server name",
                port: "1433",
                database: "Enter SQL Server database name",
                username: "Enter SQL Server username",
                password: "Enter SQL Server password",
            },
            mariadb: {
                name: "Enter connection Name",
                host: "localhost or IP address",
                port: "3306",
                database: "Enter MariaDB database name",
                username: "Enter MariaDB username",
                password: "Enter MariaDB password",
            },
        };

        return placeholders[selectedDbType][field] || "";
    };

    const getConnectionStatusIcon = (status: "success" | "failed" | null) => {
        if (status === "success") {
            return <CheckCircle className="w-5 h-5 text-green-500" />;
        } else if (status === "failed") {
            return <XCircle className="w-5 h-5 text-red-500" />;
        }
        return null;
    };

    const showExtendedFields = isEdit || (connectionStatus === "success" && tableNames.length > 0);

    return (
        <div className="space-y-4">
            {/* Credential Section */}
            {isEdit ? (
                <div className="rounded-2xl p-4 bg-white/50 dark:bg-gray-900/50 backdrop-blur-sm border border-gray-400/50 dark:border-gray-700/50 relative z-10">
                    <div className="flex flex-col gap-4 mb-4">
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-bold text-gray-900 dark:text-white">
                                Database Credentials
                            </h3>
                            <div className="flex items-center gap-2">
                                {isCredentialEditMode && (
                                    <Button
                                        type="button"
                                        // variant="outline"
                                        onClick={onTestConnection}
                                        disabled={isTestingConnection}
                                        className="h-9 px-4 text-xs bg-[#00437A] hover:bg-[#00345F] text-white border-none flex items-center gap-2 transition-all hover:opacity-90"
                                    >
                                        {/* {getConnectionStatusIcon(connectionStatus)} */}
                                        {isTestingConnection ? "Testing..." : "Test Connection"}
                                    </Button>
                                )}
                                <Button
                                    type="button"
                                    // variant="outline"
                                    onClick={onCredentialEditToggle}
                                    className="h-9 px-4 text-xs bg-[#00437A] hover:bg-[#00345F] text-white border-none"
                                >
                                    {isCredentialEditMode ? "Cancel" : "Edit Credentials"}
                                </Button>
                            </div>
                        </div>
                        {showStatus && connectionStatus && (
                            <div
                                className={`flex items-center gap-3 p-3 rounded-lg border-l-4 transition-all duration-300 animate-in slide-in-from-top-2 ${connectionStatus === "success"
                                    ? "bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 border-green-500 dark:border-green-400"
                                    : "bg-gradient-to-r from-red-50 to-rose-50 dark:from-red-900/20 dark:to-rose-900/20 border-red-500 dark:border-red-400"
                                    }`}
                            >
                                <div className="flex-shrink-0">
                                    {connectionStatus === "success" ? (
                                        <CheckCircle className="w-5 h-5 text-green-600 dark:text-green-400 animate-in zoom-in-50 duration-300" />
                                    ) : (
                                        <XCircle className="w-5 h-5 text-red-600 dark:text-red-400 animate-in zoom-in-50 duration-300" />
                                    )}
                                </div>
                                <div className="flex-1">
                                    <p
                                        className={`text-sm font-medium ${connectionStatus === "success"
                                            ? "text-green-800 dark:text-green-200"
                                            : "text-red-800 dark:text-red-200"
                                            }`}
                                    >
                                        {connectionStatus === "success"
                                            ? "Connection Successful!"
                                            : "Connection Failed"}
                                    </p>
                                    <p
                                        className={`text-xs mt-0.5 ${connectionStatus === "success"
                                            ? "text-green-700 dark:text-green-300"
                                            : "text-red-700 dark:text-red-300"
                                            }`}
                                    >
                                        {connectionStatus === "success"
                                            ? "You can now select tables and save your changes."
                                            : "Please check your credentials and try again."}
                                    </p>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Form Fields */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <label className="block text-[11px] font-medium text-gray-700 dark:text-gray-300">
                                Name <span className="text-red-500">*</span>
                            </label>
                            <Input
                                placeholder={getPlaceholderText("name")}
                                value={details.name}
                                onChange={(e) => handleInputChange("name", e.target.value)}
                                disabled={!isCredentialEditMode}
                                className={`h-9 text-xs ${errors.name ? "border-red-500" : ""} ${!isCredentialEditMode ? "cursor-not-allowed bg-gray-50 dark:bg-gray-800 border-gray-300 dark:border-gray-600" : "bg-gray-50 dark:bg-gray-800 border-gray-300 dark:border-gray-600"} transition-all`}
                            />
                            {errors.name && <p className="text-red-500 text-xs">{errors.name}</p>}
                        </div>
                        <div className="space-y-1.5">
                            <label className="block text-[11px] font-medium text-gray-700 dark:text-gray-300">
                                Host <span className="text-red-500">*</span>
                            </label>
                            <Input
                                placeholder={getPlaceholderText("host")}
                                value={details.host}
                                onChange={(e) => handleInputChange("host", e.target.value)}
                                disabled={!isCredentialEditMode}
                                className={`h-9 text-xs ${errors.host ? "border-red-500" : ""} ${!isCredentialEditMode ? "cursor-not-allowed bg-gray-50 dark:bg-gray-800 border-gray-300 dark:border-gray-600" : "bg-gray-50 dark:bg-gray-800 border-gray-300 dark:border-gray-600"} transition-all`}
                            />
                            {errors.host && <p className="text-red-500 text-xs">{errors.host}</p>}
                        </div>
                        <div className="space-y-1.5">
                            <label className="block text-[11px] font-medium text-gray-700 dark:text-gray-300">
                                Port <span className="text-red-500">*</span>
                            </label>
                            <Input
                                type="number"
                                placeholder={getPlaceholderText("port")}
                                value={details.port ?? ""}
                                onChange={(e) => handleInputChange("port", e.target.value)}
                                disabled={!isCredentialEditMode}
                                className={`h-9 text-xs ${errors.port ? "border-red-500" : ""} ${!isCredentialEditMode ? "cursor-not-allowed bg-gray-50 dark:bg-gray-800 border-gray-300 dark:border-gray-600" : "bg-gray-50 dark:bg-gray-800 border-gray-300 dark:border-gray-600"} transition-all`}
                            />
                            {errors.port && <p className="text-red-500 text-xs">{errors.port}</p>}
                        </div>
                        <div className="space-y-1.5">
                            <label className="block text-[11px] font-medium text-gray-700 dark:text-gray-300">
                                Database Name <span className="text-red-500">*</span>
                            </label>
                            <Input
                                placeholder={getPlaceholderText("database")}
                                value={details.database}
                                onChange={(e) => handleInputChange("database", e.target.value)}
                                disabled={!isCredentialEditMode}
                                className={`h-9 text-xs ${errors.database ? "border-red-500" : ""} ${!isCredentialEditMode ? "cursor-not-allowed bg-gray-50 dark:bg-gray-800 border-gray-300 dark:border-gray-600" : "bg-gray-50 dark:bg-gray-800 border-gray-300 dark:border-gray-600"} transition-all`}
                            />
                            {errors.database && <p className="text-red-500 text-xs">{errors.database}</p>}
                        </div>
                        <div className="space-y-1.5">
                            <label className="block text-[11px] font-medium text-gray-700 dark:text-gray-300">
                                Username <span className="text-red-500">*</span>
                            </label>
                            <Input
                                placeholder={getPlaceholderText("username")}
                                value={details.username}
                                onChange={(e) => handleInputChange("username", e.target.value)}
                                disabled={!isCredentialEditMode}
                                className={`h-9 text-xs ${errors.username ? "border-red-500" : ""} ${!isCredentialEditMode ? "cursor-not-allowed bg-gray-50 dark:bg-gray-800 border-gray-300 dark:border-gray-600" : "bg-gray-50 dark:bg-gray-800 border-gray-300 dark:border-gray-600"} transition-all`}
                            />
                            {errors.username && <p className="text-red-500 text-xs">{errors.username}</p>}
                        </div>
                        <div className="space-y-1.5">
                            <label className="block text-[11px] font-medium text-gray-700 dark:text-gray-300">
                                Password <span className="text-red-500">*</span>
                            </label>
                            <div className="relative">
                                <Input
                                    type={showPasswordState ? "text" : "password"}
                                    placeholder={getPlaceholderText("password")}
                                    value={details.password}
                                    onChange={(e) => handleInputChange("password", e.target.value)}
                                    disabled={!isCredentialEditMode}
                                    className={`h-9 text-xs ${errors.password ? "border-red-500 pr-10" : "pr-10"} ${!isCredentialEditMode ? "cursor-not-allowed bg-gray-50 dark:bg-gray-800 border-gray-300 dark:border-gray-600" : "bg-gray-50 dark:bg-gray-800 border-gray-300 dark:border-gray-600"} transition-all`}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPasswordState(!showPasswordState)}
                                    disabled={!isCredentialEditMode}
                                    className={`absolute inset-y-0 right-0 pr-3 flex items-center ${!isCredentialEditMode ? "cursor-not-allowed" : ""}`}
                                >
                                    {showPasswordState ? (
                                        <EyeOff className="h-4 w-4 text-gray-400" />
                                    ) : (
                                        <Eye className="h-4 w-4 text-gray-400" />
                                    )}
                                </button>
                            </div>
                            {errors.password && <p className="text-red-500 text-xs">{errors.password}</p>}
                        </div>
                        <div className="space-y-1.5 md:col-span-2">
                            <label className="flex items-center gap-2 text-[11px] font-medium text-gray-700 dark:text-gray-300">
                                Select Tables <span className="text-red-500">*</span>
                                <TooltipProvider>
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <Info className="w-3.5 h-3.5 text-gray-500 cursor-help" />
                                        </TooltipTrigger>
                                        <TooltipContent side="right" className="max-w-[200px]">
                                            <p className="text-xs">To view all the tables present in your database, you must first test the connection.</p>
                                        </TooltipContent>
                                    </Tooltip>
                                </TooltipProvider>
                            </label>
                            <MultiSelect
                                options={tableNames}
                                selected={selectedTables}
                                onChange={setSelectedTables}
                                placeholder="Select tables"
                                disabled={!isCredentialEditMode}
                            />
                        </div>
                    </div>
                </div>
            ) : (
                <div className={`grid grid-cols-1 lg:grid-cols-2 gap-4`}>
                    <div className="space-y-1.5">
                        <label className="block text-[11px] font-medium">
                            Name <span className="text-red-500">*</span>
                        </label>
                        <Input
                            placeholder={getPlaceholderText("name")}
                            value={details.name}
                            onChange={(e) => handleInputChange("name", e.target.value)}
                            className={`h-9 text-xs ${errors.name ? "border-red-500" : ""}`}
                        />
                        {errors.name && <p className="text-red-500 text-xs">{errors.name}</p>}
                    </div>
                    <div className="space-y-1.5">
                        <label className="block text-[11px] font-medium">
                            Host <span className="text-red-500">*</span>
                        </label>
                        <Input
                            placeholder={getPlaceholderText("host")}
                            value={details.host}
                            onChange={(e) => handleInputChange("host", e.target.value)}
                            className={`h-9 text-xs ${errors.host ? "border-red-500" : ""}`}
                        />
                        {errors.host && <p className="text-red-500 text-xs">{errors.host}</p>}
                    </div>
                    <div className="space-y-1.5">
                        <label className="block text-[11px] font-medium">
                            Port <span className="text-red-500">*</span>
                        </label>
                        <Input
                            type="number"
                            placeholder={getPlaceholderText("port")}
                            value={details.port ?? ""}
                            onChange={(e) => handleInputChange("port", e.target.value)}
                            className={`h-9 text-xs ${errors.port ? "border-red-500" : ""}`}
                        />
                        {errors.port && <p className="text-red-500 text-xs">{errors.port}</p>}
                    </div>
                    <div className="space-y-1.5">
                        <label className="block text-[11px] font-medium">
                            Database Name <span className="text-red-500">*</span>
                        </label>
                        <Input
                            placeholder={getPlaceholderText("database")}
                            value={details.database}
                            onChange={(e) => handleInputChange("database", e.target.value)}
                            className={`h-9 text-xs ${errors.database ? "border-red-500" : ""}`}
                        />
                        {errors.database && <p className="text-red-500 text-xs">{errors.database}</p>}
                    </div>
                    <div className="space-y-1.5">
                        <label className="block text-[11px] font-medium">
                            Username <span className="text-red-500">*</span>
                        </label>
                        <Input
                            placeholder={getPlaceholderText("username")}
                            value={details.username}
                            onChange={(e) => handleInputChange("username", e.target.value)}
                            className={`h-9 text-xs ${errors.username ? "border-red-500" : ""}`}
                        />
                        {errors.username && <p className="text-red-500 text-xs">{errors.username}</p>}
                    </div>
                    <div className="space-y-1.5">
                        <label className="block text-[11px] font-medium">
                            Password <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                            <Input
                                type={showPasswordState ? "text" : "password"}
                                placeholder={getPlaceholderText("password")}
                                value={details.password}
                                onChange={(e) => handleInputChange("password", e.target.value)}
                                className={`h-9 text-xs ${errors.password ? "border-red-500 pr-10" : "pr-10"}`}
                            />
                            <button
                                type="button"
                                onClick={() => setShowPasswordState(!showPasswordState)}
                                className="absolute inset-y-0 right-0 pr-3 flex items-center"
                            >
                                {showPasswordState ? (
                                    <EyeOff className="h-4 w-4 text-gray-400" />
                                ) : (
                                    <Eye className="h-4 w-4 text-gray-400" />
                                )}
                            </button>
                        </div>
                        {errors.password && <p className="text-red-500 text-xs">{errors.password}</p>}
                    </div>
                </div>
            )}

            {showExtendedFields && (
                <>
                    {!isEdit && (
                        <div className="space-y-1.5 scrollable-content">
                            <label className="block text-[11px] font-medium">
                                Select Tables <span className="text-red-500">*</span>
                            </label>
                            <MultiSelect
                                options={tableNames}
                                selected={selectedTables}
                                onChange={setSelectedTables}
                                placeholder="Select tables"
                            />
                        </div>
                    )}

                    <div className="space-y-1.5 relative" ref={dropdownRef}>
                        <label className="block text-[11px] font-medium">
                            Preferred Response Currency (Optional)
                        </label>
                        <button
                            type="button"
                            onClick={() => setIsOpen(!isOpen)}
                            className="w-full p-2 border rounded-md flex items-center justify-between cursor-pointer bg-white dark:bg-gray-800 transition-colors"
                        >
                            <span className={details.currency ? "text-foreground" : "text-gray-500"}>
                                {selectedCurrencyLabel || "In which currency do you want the answer?"}
                            </span>
                            <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                        </button>

                        {isOpen && (
                            <div className="absolute z-10 w-full mt-1 bg-white dark:bg-gray-800 border-2 border-gray-300 dark:border-gray-600 rounded-md shadow-xl max-h-60 overflow-auto scrollable-content">
                                <div className="p-0">
                                    {currencyOptions.map((option) => (
                                        <div
                                            key={option.value}
                                            onClick={() => {
                                                handleInputChange("currency", option.value);
                                                setIsOpen(false);
                                            }}
                                            className={`flex items-center p-2 hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer transition-colors ${details.currency === option.value ? "bg-gray-100 dark:bg-gray-700" : ""
                                                }`}
                                        >
                                            {option.label}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Custom Prompt  and Predefined Questions   */}
                    {/* <div className="space-y-2">
                        <label className="flex items-center text-sm font-medium">
                            Custom Prompt (Optional)
                            <InfoTooltip content={InfoTooltipContent} />
                        </label>
                        <Textarea
                            placeholder="Enter custom prompt for this database connection"
                            value={customPrompt}
                            onChange={(e) => e.target.value.length <= 1000 && setCustomPrompt(e.target.value)}
                            className="min-h-[100px] max-h-[300px] resize-y overflow-y-auto"
                        />
                        <p className="text-xs text-gray-500">Character count: {customPrompt.length} / 1000</p>
                    </div> */}

                    <div className="space-y-4">
                        <div className="flex items-center gap-2 border-b pb-1 scrollable-content">
                            <h4 className="text-md font-semibold tracking-tight">Predefined Questions</h4>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-4 rounded-xl bg-gray-50/50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-700 shadow-sm">
                            <QuestionManager
                                title="TalkSight Questions"
                                questions={predefinedQuestions?.talksight || []}
                                onChange={(questions) =>
                                    setPredefinedQuestions({ ...predefinedQuestions, talksight: questions })
                                }
                                placeholder="e.g. What is the admission date?"
                            />
                            <QuestionManager
                                title="Dashboard Questions"
                                questions={predefinedQuestions?.dashboard || []}
                                onChange={(questions) =>
                                    setPredefinedQuestions({ ...predefinedQuestions, dashboard: questions })
                                }
                                placeholder="e.g. Show me total claims"
                            />
                        </div>
                    </div>
                </>
            )}

            {!isEdit && showStatus && connectionStatus && (
                <div
                    className={`flex items-center gap-3 p-3 rounded-lg border-l-4 transition-all duration-300 animate-in slide-in-from-top-2 ${connectionStatus === "success"
                        ? "bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 border-green-500 dark:border-green-400"
                        : "bg-gradient-to-r from-red-50 to-rose-50 dark:from-red-900/20 dark:to-rose-900/20 border-red-500 dark:border-red-400"
                        }`}
                >
                    <div className="flex-shrink-0">
                        {connectionStatus === "success" ? (
                            <CheckCircle className="w-5 h-5 text-green-600 dark:text-green-400 animate-in zoom-in-50 duration-300" />
                        ) : (
                            <XCircle className="w-5 h-5 text-red-600 dark:text-red-400 animate-in zoom-in-50 duration-300" />
                        )}
                    </div>
                    <div className="flex-1">
                        <p
                            className={`text-sm font-medium ${connectionStatus === "success"
                                ? "text-green-800 dark:text-green-200"
                                : "text-red-800 dark:text-red-200"
                                }`}
                        >
                            {connectionStatus === "success"
                                ? "Connection Successful!"
                                : "Connection Failed"}
                        </p>
                        <p
                            className={`text-xs mt-0.5 ${connectionStatus === "success"
                                ? "text-green-700 dark:text-green-300"
                                : "text-red-700 dark:text-red-300"
                                }`}
                        >
                            {connectionStatus === "success"
                                ? "Please select tables and register your database."
                                : "Please check your credentials and try again."}
                        </p>
                    </div>
                </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3 pt-4">
                {!isEdit && (
                    <Button
                        variant="outline"
                        onClick={onTestConnection}
                        disabled={isTestingConnection}
                        className="flex items-center gap-2 w-full sm:w-auto h-9 text-xs"
                    >
                        {getConnectionStatusIcon(connectionStatus)}
                        {isTestingConnection ? "Testing..." : "Test Connection"}
                    </Button>
                )}

                <Button
                    onClick={onSave}
                    disabled={
                        isSaving ||
                        (!isEdit && connectionStatus !== "success") ||
                        !selectedTables.length ||
                        (isEdit && !isDirty) ||
                        (isEdit && areCredentialsChanged && connectionStatus !== "success")
                    }
                    className="bg-[#00437A] hover:bg-[#003366] w-full sm:w-auto flex items-center gap-2 text-white font-medium disabled:opacity-50 order-1"
                >
                    {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                    {saveButtonText}
                </Button>

                {showCancel && (
                    <Button variant="outline" onClick={onCancel} className="w-full sm:w-auto h-9 text-xs order-3">
                        Cancel
                    </Button>
                )}
            </div>
        </div>
    );
};

export default DatabaseForm;