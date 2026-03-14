import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface DeleteConfirmModalProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => void;
    isLoading: boolean;
    isDark: boolean;
    userName: string;
}

const DeleteConfirmModal = ({
    isOpen,
    onClose,
    onConfirm,
    isLoading,
    isDark,
    userName,
}: DeleteConfirmModalProps) => {
    if (!isOpen) return null;

    return createPortal(
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[100] backdrop-blur-sm">
            <div
                className={`rounded-lg p-6 w-full max-w-md shadow-2xl border ${isDark ? "bg-gray-900 border-gray-700" : "bg-white border-gray-200"
                    }`}
            >
                <div className="flex justify-between items-center mb-6">
                    <h3 className={`text-xl font-bold ${isDark ? "text-white" : "text-gray-900"}`}>
                        Confirm Delete
                    </h3>
                    <Button
                        variant="ghost"
                        onClick={onClose}
                        className={`p-2 rounded-lg transition-colors ${isDark ? "hover:bg-gray-700 text-gray-400" : "hover:bg-gray-100 text-gray-500"
                            }`}
                    >
                        <X className="w-5 h-5" />
                    </Button>
                </div>

                <p className={`text-sm ${isDark ? "text-gray-300" : "text-gray-700"} mb-6`}>
                    Are you sure you want to delete the user <strong>{userName}</strong>? This action cannot be undone.
                </p>

                <div className="flex gap-3 justify-end">
                    <Button
                        variant="outline"
                        onClick={onClose}
                        className={`flex-1 sm:flex-none sm:min-w-[100px] ${isDark ? "border-gray-600 text-gray-300 hover:bg-gray-800" : "border-gray-300 text-gray-700 hover:bg-gray-50"
                            }`}
                        disabled={isLoading}
                    >
                        Cancel
                    </Button>
                    <Button
                        variant="destructive"
                        className="flex-1 sm:flex-none sm:min-w-[100px] bg-red-600 hover:bg-red-700 text-white"
                        onClick={onConfirm}
                        disabled={isLoading}
                    >
                        {isLoading ? "Deleting..." : "Delete"}
                    </Button>
                </div>
            </div>
        </div>,
        document.body
    );
};

export default DeleteConfirmModal;