import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "../ui/input";

interface InviteUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  inviteData: { email: string; role: "Admin" | "User" };
  onInviteDataChange: (newData: {
    email: string;
    role: "Admin" | "User";
  }) => void;
  onSubmit: () => void;
  isLoading: boolean;
  isDark: boolean;
}

const InviteUserModal = ({
  isOpen,
  onClose,
  inviteData,
  onInviteDataChange,
  onSubmit,
  isLoading,
  isDark,
}: InviteUserModalProps) => {
  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[100] backdrop-blur-sm">
      <div
        className={`rounded-lg p-6 w-full max-w-md shadow-2xl border ${isDark
          ? "bg-gray-900 border-gray-700"
          : "bg-white border-gray-200"
          }`}
      >
        <div className="flex justify-between items-center mb-6">
          <h3
            className={`text-xl font-bold ${isDark ? "text-white" : "text-gray-900"
              }`}
          >
            Invite New User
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

        <div className="space-y-4">
          <div>
            <label
              className={`block text-sm font-medium mb-2 ${isDark ? "text-gray-300" : "text-gray-700"
                }`}
            >
              Email Address
            </label>
            <Input
              type="email"
              placeholder="Enter email address"
              value={inviteData.email}
              onChange={(e) =>
                onInviteDataChange({ ...inviteData, email: e.target.value })
              }
              className={`${isDark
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
              Role
            </label>
            <select
              value={inviteData.role}
              onChange={(e) =>
                onInviteDataChange({
                  ...inviteData,
                  role: e.target.value as "Admin" | "User",
                })
              }
              className={`w-full p-3 rounded-lg border transition-colors ${isDark
                ? "bg-gray-800 border-gray-600 text-white"
                : "bg-gray-50 border-gray-300 text-gray-900"
                }`}
            >
              {/* <option value="Viewer">Viewer</option> */}
              <option value="User">User</option>
              <option value="Admin">Admin</option>
            </select>
          </div>
        </div>

        <div className="mt-4 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
          <p className="text-sm text-blue-700 dark:text-blue-300">
            <strong>Note:</strong> User will receive an email with login
            credentials and will be prompted to change their password on first
            login.
          </p>
        </div>

        <div className="flex gap-3 mt-6 justify-end">
          <Button
            variant="outline"
            onClick={onClose}
            className={`flex-1 sm:flex-none sm:min-w-[100px] ${isDark
              ? "border-gray-600 text-gray-300 hover:bg-gray-800"
              : "border-gray-300 text-gray-700 hover:bg-gray-50"
              }`}
          >
            Cancel
          </Button>
          <Button
            className="flex-1 sm:flex-none sm:min-w-[100px] bg-gradient-to-r from-[#00437A] to-[#005A9C] hover:from-[#005A9C] hover:to-[#0071C1] text-white"
            onClick={onSubmit}
            disabled={isLoading}
          >
            {isLoading ? "Sending..." : "Send Invite"}
          </Button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default InviteUserModal;