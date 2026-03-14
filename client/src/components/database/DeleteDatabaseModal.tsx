import { Button } from "@/components/ui/button";
import { X, Loader2 } from "lucide-react";
import React from "react";

interface DeleteDatabaseModalProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => void;
    databaseName: string;
    isLoading?: boolean;
}

const DeleteDatabaseModal: React.FC<DeleteDatabaseModalProps> = ({
    isOpen,
    onClose,
    onConfirm,
    databaseName,
    isLoading = false,
}) => {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white dark:bg-gray-800 rounded-lg p-6 w-full max-w-md">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-xl font-semibold">Confirm Deletion</h3>
                    <Button variant="ghost" onClick={onClose}>
                        <X className="w-5 h-5" />
                    </Button>
                </div>
                <div className="space-y-4">
                    <p className="text-sm text-gray-600 dark:text-gray-300">
                        Are you sure you want to delete the database connection "{databaseName}"? This action cannot be undone.
                    </p>
                    <div className="flex flex-col sm:flex-row gap-3 pt-4 justify-end">
                        <Button variant="outline" onClick={onClose} className="w-full sm:w-auto">
                            Cancel
                        </Button>
                        <Button
                            variant="destructive"
                            onClick={onConfirm}
                            disabled={isLoading}
                            className="bg-red-600 hover:bg-red-700 w-full sm:w-auto text-white flex items-center justify-center gap-2"
                        >
                            {isLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                            {isLoading ? "Deleting..." : "Confirm Delete"}
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default DeleteDatabaseModal;