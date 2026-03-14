import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useDatabaseConnections } from "@/hooks/useDatabaseConnections";
import { ConnectionDetails, DatabaseType, DB_TYPES, FormErrorsDatabase, PredefinedQuestions, RegisteredDatabase, } from "@/types/database.types";
import { ArrowLeft, CheckCircle, Database, Loader2, Plus } from "lucide-react";
import React, { useState } from "react";
import DatabaseForm from "./database/DatabaseForm";
import DeleteDatabaseModal from "./database/DeleteDatabaseModal";
import EditDatabaseModal from "./database/EditDatabaseModal";
import MasterDatabaseList from "./database/MasterDatabaseList";
import RegisteredDatabaseTable from "./database/RegisteredDatabaseTable";

const DatabaseConnectionSettings: React.FC = () => {
  const {
    selectedDbType,
    setSelectedDbType,
    registeredDatabases,
    isLoading,
    isRegistering,
    isUpdating,
    isDeleting,
    isTestingConnection,
    connectionStatus,
    setConnectionStatus,
    tableNames,
    setTableNames,
    handleTestConnection,
    handleRegisterDatabase,
    handleUpdateDatabase,
    handleDeleteDatabase,
    allDatabases,
    isFetchingAll,
    fetchAllDatabases,
  } = useDatabaseConnections();

  const [details, setDetails] = useState<ConnectionDetails>({
    name: "",
    host: "",
    port: DB_TYPES.find((db) => db.id === selectedDbType)?.defaultPort,
    database: "",
    username: "",
    password: "",
    currency: "",
  });
  const [errors, setErrors] = useState<FormErrorsDatabase>({});
  const [showPassword, setShowPassword] = useState(false);
  const [selectedTables, setSelectedTables] = useState<string[]>([]);
  const [customPrompt, setCustomPrompt] = useState("");
  const [predefinedQuestions, setPredefinedQuestions] = useState<PredefinedQuestions>({
    talksight: [],
    dashboard: [],
  });

  const [editingDatabase, setEditingDatabase] = useState<RegisteredDatabase | null>(null);
  const [deletingDatabase, setDeletingDatabase] = useState<RegisteredDatabase | null>(null);
  const [view, setView] = useState<"list" | "form">("list");

  const resetCreateForm = (dbType?: DatabaseType) => {
    const type = dbType || selectedDbType;
    setDetails({
      name: "",
      host: "",
      port: DB_TYPES.find((db) => db.id === type)?.defaultPort,
      database: "",
      username: "",
      password: "",
      currency: "",
    });
    setErrors({});
    setConnectionStatus(null);
    setTableNames([]);
    setSelectedTables([]);
    setCustomPrompt("");
    setPredefinedQuestions({ talksight: [], dashboard: [] });
  };

  const handleDbTypeChange = (dbType: DatabaseType) => {
    setSelectedDbType(dbType);
    resetCreateForm(dbType);
  };

  const handleInputChange = (field: keyof ConnectionDetails, value: string) => {
    setDetails((prev) => ({
      ...prev,
      [field]: field === "port" ? (value ? Number(value) : undefined) : value,
    }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
    if (field !== "currency" && field !== "name") {
      setConnectionStatus(null);
    }
  };

  const onTest = async () => {
    const result = await handleTestConnection(details);
    if (!result.success && result.errors) {
      setErrors(result.errors);
    }
  };

  const onRegister = async () => {
    const result = await handleRegisterDatabase(
      details,
      selectedTables,
      predefinedQuestions,
      customPrompt
    );
    if (result.success) {
      resetCreateForm();
      setView("list");
      fetchAllDatabases(); // Refresh the master list
    } else if (result.errors) {
      setErrors(result.errors);
    }
  };

  return (
    <Card className="w-full rounded-xl shadow-sm">
      <CardHeader className="p-4 sm:p-6 border-b">
        <div className="flex justify-between items-center w-full">
          <CardTitle className="text-xl font-semibold flex items-center gap-2">
            <Database className="w-5 h-5 text-blue-500" />
            {view === "list" ? "Database Connections" : "New Database Connection"}
          </CardTitle>
          {view === "list" ? (
            <Button
              onClick={() => {
                setSelectedDbType("mongodb");
                resetCreateForm("mongodb");
                setView("form");
              }}
              className="bg-[#00437A] hover:bg-[#00345F] text-white flex items-center gap-2 h-9 px-4 rounded-lg transition-all text-xs"
            >
              <Plus className="w-4 h-4" />
              Add Database
            </Button>
          ) : (
            <Button
              variant="outline"
              onClick={() => {
                resetCreateForm("mongodb");
                setView("list");
              }}
              className="flex items-center gap-2 h-9 px-4 text-xs"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to List
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="p-4">
        {view === "list" ? (
          <MasterDatabaseList
            databases={allDatabases}
            isLoading={isFetchingAll}
            onEdit={(db) => {
              setEditingDatabase(db);
              setSelectedDbType(db.db_type);
            }}
            onDelete={setDeletingDatabase}
          />
        ) : (
          <>
            <div className="space-y-3 mb-4">
              <label className="block text-xs font-medium">
                Database Type <span className="text-red-500">*</span>
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                {DB_TYPES.map((dbType) => (
                  <button
                    key={dbType.id}
                    onClick={() => handleDbTypeChange(dbType.id)}
                    className={`relative p-2.5 rounded-lg border-2 transition-all duration-200 ${selectedDbType === dbType.id
                      ? "border-blue-500 bg-blue-50 dark:bg-blue-900"
                      : "border-gray-200 hover:border-gray-300"
                      }`}
                  >
                    <div className="flex flex-col items-center space-y-1.5">
                      <div className={`w-7 h-7 rounded ${dbType.color} flex items-center justify-center`}>
                        <Database className="w-3.5 h-3.5 text-white" />
                      </div>
                      <span className="text-[11px] font-medium">{dbType.name}</span>
                    </div>
                    {selectedDbType === dbType.id && (
                      <div className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-blue-500 rounded-full flex items-center justify-center">
                        <CheckCircle className="w-2.5 h-2.5 text-white" />
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </div>

            <DatabaseForm
              selectedDbType={selectedDbType}
              details={details}
              errors={errors}
              showPasswordState={showPassword}
              setShowPasswordState={setShowPassword}
              handleInputChange={handleInputChange}
              connectionStatus={connectionStatus}
              tableNames={tableNames}
              selectedTables={selectedTables}
              setSelectedTables={setSelectedTables}
              customPrompt={customPrompt}
              setCustomPrompt={setCustomPrompt}
              predefinedQuestions={predefinedQuestions}
              setPredefinedQuestions={setPredefinedQuestions}
              isTestingConnection={isTestingConnection}
              onTestConnection={onTest}
              onSave={onRegister}
              saveButtonText={isRegistering ? "Registering..." : "Register Database"}
              isSaving={isRegistering}
            />

            <div className="mt-8 border-t pt-6">
              <h3 className="text-base font-semibold mb-4">Registered {DB_TYPES.find(d => d.id === selectedDbType)?.name} Databases</h3>
              {isLoading && registeredDatabases.length === 0 ? (
                <div className="flex justify-center items-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
                  <div className="ml-2 text-gray-500">Loading databases...</div>
                </div>
              ) : (
                <div className="space-y-8">
                  {DB_TYPES.filter((type) => type.id === selectedDbType).map((type) => (
                    <RegisteredDatabaseTable
                      key={type.id}
                      dbTypeInfo={type}
                      databases={registeredDatabases.filter((db) => db.db_type === selectedDbType)}
                      onEdit={setEditingDatabase}
                      onDelete={(id) => setDeletingDatabase(registeredDatabases.find((db) => db.id === id) || null)}
                    />
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {editingDatabase && (
          <EditDatabaseModal
            database={editingDatabase}
            isOpen={!!editingDatabase}
            onClose={() => setEditingDatabase(null)}
            onTest={handleTestConnection}
            onSave={async (details, tables, questions, prompt) => {
              const res = await handleUpdateDatabase(editingDatabase.db_type, details, tables, questions, prompt);
              if (res.success) {
                setEditingDatabase(null);
                fetchAllDatabases();
              }
              return res;
            }}
            isTesting={isTestingConnection}
            isSaving={isUpdating}
            connectionStatus={connectionStatus}
            setConnectionStatus={setConnectionStatus}
            tableNames={tableNames}
            setTableNames={setTableNames}
          />
        )}

        {deletingDatabase && (
          <DeleteDatabaseModal
            isOpen={!!deletingDatabase}
            onClose={() => setDeletingDatabase(null)}
            onConfirm={async () => {
              const res = await handleDeleteDatabase(deletingDatabase);
              if (res.success) {
                setDeletingDatabase(null);
                fetchAllDatabases();
              }
            }}
            databaseName={deletingDatabase.name || deletingDatabase.database_name}
            isLoading={isDeleting}
          />
        )}
      </CardContent>
    </Card>
  );
};

export default DatabaseConnectionSettings;