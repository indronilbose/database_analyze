import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "../ui/input";

interface EditUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  editData: {
    first_name: string;
    last_name: string;
    role: "Admin" | "User";
    status: "active" | "inactive";
  };
  onEditDataChange: (newData: {
    first_name: string;
    last_name: string;
    role: "Admin" | "User";
    status: "active" | "inactive";
  }) => void;
  onSubmit: () => void;
  isLoading: boolean;
  isDark: boolean;
  userEmail: string;
}

const EditUserModal = ({
  isOpen,
  onClose,
  editData,
  onEditDataChange,
  onSubmit,
  isLoading,
  isDark,
  userEmail,
}: EditUserModalProps) => {
  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black bg-opacity-50 backdrop-blur-sm p-4">
      <div
        className={`w-full max-w-lg rounded-lg shadow-2xl border flex flex-col max-h-[90vh] ${isDark
          ? "bg-gray-900 border-gray-700"
          : "bg-white border-gray-200"
          }`}
      >
        <div className="flex-shrink-0 flex justify-between items-center p-4 border-b border-gray-100 dark:border-gray-800">
          <h3
            className={`text-xl font-bold ${isDark ? "text-white" : "text-gray-900"
              }`}
          >
            Edit User
          </h3>
          <Button
            variant="ghost"
            onClick={onClose}
            className={`p-2 rounded-lg transition-colors ${isDark
              ? "hover:bg-gray-700 text-gray-400"
              : "hover:bg-gray-100 text-gray-500"
              }`}
          >
            <X className="w-5 h-5" />
          </Button>
        </div>

        <div className="overflow-y-auto flex-1 space-y-4 p-6 scrollable-content">
          <div>
            <label
              className={`block text-sm font-medium mb-2 ${isDark ? "text-gray-300" : "text-gray-700"
                }`}
            >
              First Name
            </label>
            <Input
              type="text"
              placeholder="Enter first name"
              value={editData.first_name}
              onChange={(e) =>
                onEditDataChange({ ...editData, first_name: e.target.value })
              }
              className={`w-full ${isDark
                ? "bg-gray-800 border-gray-600 text-white"
                : "bg-gray-50 border-gray-300 text-gray-900"
                }`}
            />
          </div>

          <div>
            <label
              className={`block text-sm font-medium mb-2 ${isDark ? "text-gray-300" : "text-gray-700"
                }`}
            >
              Last Name
            </label>
            <Input
              type="text"
              placeholder="Enter last name"
              value={editData.last_name}
              onChange={(e) =>
                onEditDataChange({ ...editData, last_name: e.target.value })
              }
              className={`w-full ${isDark
                ? "bg-gray-800 border-gray-600 text-white"
                : "bg-gray-50 border-gray-300 text-gray-900"
                }`}
            />
          </div>

          <div>
            <label
              className={`block text-sm font-medium mb-2 ${isDark ? "text-gray-300" : "text-gray-700"
                }`}
            >
              Email (read-only)
            </label>
            <Input
              type="email"
              value={userEmail}
              disabled
              className={`w-full cursor-not-allowed ${isDark
                ? "bg-gray-800 border-gray-600 text-gray-400"
                : "bg-gray-50 border-gray-300 text-gray-500"
                }`}
            />
          </div>

          <div>
            <label
              className={`block text-sm font-medium mb-2 ${isDark ? "text-gray-300" : "text-gray-700"
                }`}
            >
              Role
            </label>
            <select
              value={editData.role}
              onChange={(e) =>
                onEditDataChange({
                  ...editData,
                  role: e.target.value as "Admin" | "User",
                })
              }
              className={`w-full p-3 rounded-lg border transition-colors ${isDark
                ? "bg-gray-800 border-gray-600 text-white"
                : "bg-gray-50 border-gray-300 text-gray-900"
                }`}
            >
              <option value="User">User</option>
              <option value="Admin">Admin</option>
            </select>
          </div>

          <div>
            <label
              className={`block text-sm font-medium mb-2 ${isDark ? "text-gray-300" : "text-gray-700"
                }`}
            >
              Status
            </label>
            <select
              value={editData.status}
              onChange={(e) =>
                onEditDataChange({
                  ...editData,
                  status: e.target.value as "active" | "inactive",
                })
              }
              className={`w-full p-3 rounded-lg border transition-colors ${isDark
                ? "bg-gray-800 border-gray-600 text-white"
                : "bg-gray-50 border-gray-300 text-gray-900"
                }`}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>


        <div className="flex flex-col sm:flex-row gap-3 p-6 border-t border-gray-100 dark:border-gray-800">
          <Button
            variant="outline"
            onClick={onClose}
            className={`flex-1 ${isDark
              ? "border-gray-600 text-gray-300 hover:bg-gray-800"
              : "border-gray-300 text-gray-700 hover:bg-gray-50"
              }`}
          >
            Cancel
          </Button>
          <Button
            className="flex-1 bg-[#00437A] hover:bg-[#003366] text-white"
            onClick={onSubmit}
            disabled={isLoading}
          >
            {isLoading ? "Updating..." : "Update User"}
          </Button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default EditUserModal;