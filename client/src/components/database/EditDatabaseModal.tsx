import { Button } from "@/components/ui/button";
import { ConnectionDetails, FormErrorsDatabase, PredefinedQuestions, RegisteredDatabase } from "@/types/database.types";
import { X } from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import DatabaseForm from "./DatabaseForm";

interface EditDatabaseModalProps {
    database: RegisteredDatabase;
    isOpen: boolean;
    onClose: () => void;
    onTest: (details: ConnectionDetails) => Promise<{ success: boolean; tableNames?: string[]; errors?: FormErrorsDatabase }>;
    onSave: (details: ConnectionDetails, tables: string[], questions: PredefinedQuestions, prompt: string) => Promise<{ success: boolean; errors?: FormErrorsDatabase }>;
    isTesting: boolean;
    isSaving: boolean;
    connectionStatus: "success" | "failed" | null;
    setConnectionStatus: (status: "success" | "failed" | null) => void;
    tableNames: string[];
    setTableNames: (tables: string[]) => void;
}

const EditDatabaseModal: React.FC<EditDatabaseModalProps> = ({
    database,
    isOpen,
    onClose,
    onTest,
    onSave,
    isTesting,
    isSaving,
    connectionStatus,
    setConnectionStatus,
    tableNames,
    setTableNames,
}) => {
    const [details, setDetails] = useState<ConnectionDetails>({
        name: database.name || "",
        host: database.host_name || "",
        port: database.port,
        database: database.database_name,
        username: database.username || "",
        password: database.password || "",
        currency: database.currency || "",
    });
    const [errors, setErrors] = useState<FormErrorsDatabase>({});
    const [showPassword, setShowPassword] = useState(false);
    const [selectedTables, setSelectedTables] = useState<string[]>(database.tables);
    const [customPrompt, setCustomPrompt] = useState(database.custom_prompt || "");
    const [predefinedQuestions, setPredefinedQuestions] = useState<PredefinedQuestions>(
        database.predefined_questions || { talksight: [], dashboard: [] }
    );
    const [isCredentialEditMode, setIsCredentialEditMode] = useState(false);
    const [areCredentialsChanged, setAreCredentialsChanged] = useState(false);

    const isDirty = useMemo(() => {
        const isDetailsDirty =
            details.name !== (database.name || "") ||
            details.host !== (database.host_name || "") ||
            details.port !== database.port ||
            details.database !== database.database_name ||
            details.username !== (database.username || "") ||
            details.password !== (database.password || "") ||
            details.currency !== (database.currency || "");

        const isTablesDirty = JSON.stringify([...selectedTables].sort()) !== JSON.stringify([...database.tables].sort());
        const isPromptDirty = (customPrompt || "") !== (database.custom_prompt || "");

        const initialQuestions = database.predefined_questions || { talksight: [], dashboard: [] };
        const isQuestionsDirty = JSON.stringify(predefinedQuestions) !== JSON.stringify(initialQuestions);

        return isDetailsDirty || isTablesDirty || isPromptDirty || isQuestionsDirty;
    }, [details, selectedTables, customPrompt, predefinedQuestions, database]);

    useEffect(() => {
        if (isOpen) {
            setTableNames(database.tables);
        }
    }, [isOpen, database.tables, setTableNames]);

    const handleInputChange = (field: keyof ConnectionDetails, value: string) => {
        setDetails((prev) => ({
            ...prev,
            [field]: field === "port" ? (value ? Number(value) : undefined) : value,
        }));
        setErrors((prev) => ({ ...prev, [field]: undefined }));
        if (field !== "currency" && field !== "name") {
            setConnectionStatus(null);
        }

        const connectionFields: (keyof ConnectionDetails)[] = ["host", "port", "database", "username", "password"];
        if (connectionFields.includes(field) || field === "name") {
            setAreCredentialsChanged(true);
        }
    };

    const handleTableChange = (newTables: string[]) => {
        setSelectedTables(newTables);
    };

    const handleCredentialEditToggle = () => {
        if (isCredentialEditMode) {
            // Cancel edit mode - reset to original values
            setDetails({
                name: database.name || "",
                host: database.host_name || "",
                port: database.port,
                database: database.database_name,
                username: database.username || "",
                password: database.password || "",
                currency: database.currency || "",
            });
            setSelectedTables(database.tables);
            setErrors({});
            setAreCredentialsChanged(false);
        } else {
            // Entering edit mode
            setShowPassword(true);
        }
        setIsCredentialEditMode(!isCredentialEditMode);
    };

    const handleTest = async () => {
        const result = await onTest(details);
        if (!result.success && result.errors) {
            setErrors(result.errors);
        } else if (result.success) {
            setAreCredentialsChanged(false);
        }
    };

    const handleSave = async () => {
        const result = await onSave(details, selectedTables, predefinedQuestions, customPrompt);
        if (!result.success && result.errors) {
            setErrors(result.errors);
        } else if (result.success) {
            onClose();
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 transition-all duration-300">
            <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col border border-gray-200 dark:border-gray-800">
                <div className="flex-shrink-0 flex justify-between items-center p-6 border-b border-gray-100 dark:border-gray-800 bg-gray-50/30 dark:bg-gray-800/20 rounded-t-2xl">
                    <div className="flex flex-col">
                        <h3 className="text-2xl font-bold text-gray-900 dark:text-white">Edit Connection</h3>
                        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Update details for {database.name || database.database_name}</p>
                    </div>
                    <Button variant="ghost" size="icon" onClick={onClose} className="rounded-full hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors">
                        <X className="w-5 h-5 text-gray-500 hover:text-gray-900 dark:hover:text-white" />
                    </Button>
                </div>
                <div className="overflow-y-auto flex-1 p-6 scrollable-content custom-scrollbar">
                    <DatabaseForm
                        selectedDbType={database.db_type}
                        details={details}
                        errors={errors}
                        showPasswordState={showPassword}
                        setShowPasswordState={setShowPassword}
                        handleInputChange={handleInputChange}
                        connectionStatus={connectionStatus}
                        tableNames={tableNames}
                        selectedTables={selectedTables}
                        setSelectedTables={handleTableChange}
                        customPrompt={customPrompt}
                        setCustomPrompt={setCustomPrompt}
                        predefinedQuestions={predefinedQuestions}
                        setPredefinedQuestions={setPredefinedQuestions}
                        isTestingConnection={isTesting}
                        onTestConnection={handleTest}
                        onSave={handleSave}
                        saveButtonText={isSaving ? "Updating Connection..." : "Update Database Connection"}
                        isSaving={isSaving}
                        onCancel={onClose}
                        showCancel
                        isEdit={true}
                        isDirty={isDirty}
                        isCredentialEditMode={isCredentialEditMode}
                        onCredentialEditToggle={handleCredentialEditToggle}
                        areCredentialsChanged={areCredentialsChanged}
                    />
                </div>
            </div>
        </div>
    );
};

export default EditDatabaseModal;