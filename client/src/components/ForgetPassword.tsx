import { useTheme } from "@/components/ui/themeProvider";
import { axiosInstance, useAuth } from "@/contexts/AuthContext";
import { Eye, EyeOff, Lock } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { validateUpdatePassword } from "@/utils/auth.validation";

type FormErrors = {
    currentPassword?: string;
    newPassword?: string;
    confirmPassword?: string;
};

const ForgetPassword = () => {
    const { theme } = useTheme();
    const { user }: any = useAuth();
    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [errors, setErrors] = useState<FormErrors>({});
    const [isUpdating, setIsUpdating] = useState(false);
    const [showCurrentPassword, setShowCurrentPassword] = useState(false);
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const isDark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);

    const validateForm = () => {
        const result = validateUpdatePassword({ currentPassword, newPassword, confirmPassword });
        if (!result.success) {
            return result.errors;
        }
        return {};
    };

    const handlePasswordUpdate = async () => {
        const validationErrors = validateForm();
        if (Object.keys(validationErrors).length > 0) {
            setErrors(validationErrors);
            toast.error("Please fix the validation errors");
            return;
        }

        setIsUpdating(true);

        try {
            const payload = {
                id: user?.id,
                currentPassword,
                newPassword,
            };
            const response = await axiosInstance.put(
                `${import.meta.env.VITE_API_AUTH_URL}/auth/update-password`,
                payload
            );

            if (response?.data?.success) {
                toast.success("Password updated successfully!");
                setCurrentPassword("");
                setNewPassword("");
                setConfirmPassword("");
                setErrors({});
            } else {
                toast.error("Failed to update password");
            }
        } catch (error: any) {
            console.error("Error updating password:", error);
            const errorMessage = error?.response?.data?.message || "Failed to update password. Please try again.";
            toast.error(errorMessage);
        } finally {
            setIsUpdating(false);
        }
    };

    const handleCancel = () => {
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setErrors({});
    };

    return (
        <div className={`rounded-2xl p-4 mb-4 ${isDark ? 'bg-gray-900/50 border-gray-700/50' : 'bg-white/50 border-gray-200/50'} backdrop-blur-sm border`}>
            <div className="flex items-center gap-3 mb-4">
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${isDark ? 'bg-gradient-to-br from-red-900/50 to-orange-900/50' : 'bg-gradient-to-br from-red-100 to-orange-100'}`}>
                    <Lock className={`w-4 h-4 ${isDark ? 'text-red-400' : 'text-red-600'}`} />
                </div>
                <div>
                    <h3 className={`text-base font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                        Change Password
                    </h3>
                    <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                        Update your account password
                    </p>
                </div>
            </div>

            <div className="grid grid-cols-1 gap-4">
                <div className="space-y-1.5">
                    <label className={`block text-[11px] font-medium ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                        Current Password <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                        <Input
                            type={showCurrentPassword ? "text" : "password"}
                            placeholder="Enter current password"
                            value={currentPassword}
                            onChange={(e) => {
                                setCurrentPassword(e.target.value);
                                if (errors.currentPassword)
                                    setErrors((prev) => ({ ...prev, currentPassword: undefined }));
                            }}
                            className={`pr-12 ${isDark ? 'bg-gray-800 border-gray-600 text-white' : 'bg-gray-50 border-gray-300 text-gray-900'} transition-all`}
                        />
                        <button
                            type="button"
                            onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                            className={`absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors ${isDark ? 'text-gray-400 hover:text-gray-300' : 'text-gray-500 hover:text-gray-700'}`}
                        >
                            {showCurrentPassword ? (
                                <EyeOff className="w-4 h-4" />
                            ) : (
                                <Eye className="w-4 h-4" />
                            )}
                        </button>
                    </div>
                    {errors.currentPassword && (
                        <p className="text-red-500 text-xs mt-1">
                            {errors.currentPassword}
                        </p>
                    )}
                </div>

                <div className="space-y-1.5">
                    <label className={`block text-[11px] font-medium ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                        New Password <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                        <Input
                            type={showNewPassword ? "text" : "password"}
                            placeholder="Enter new password"
                            value={newPassword}
                            onChange={(e) => {
                                setNewPassword(e.target.value);
                                if (errors.newPassword)
                                    setErrors((prev) => ({ ...prev, newPassword: undefined }));
                            }}
                            className={`pr-12 ${isDark ? 'bg-gray-800 border-gray-600 text-white' : 'bg-gray-50 border-gray-300 text-gray-900'} transition-all`}
                        />
                        <button
                            type="button"
                            onClick={() => setShowNewPassword(!showNewPassword)}
                            className={`absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors ${isDark ? 'text-gray-400 hover:text-gray-300' : 'text-gray-500 hover:text-gray-700'}`}
                        >
                            {showNewPassword ? (
                                <EyeOff className="w-4 h-4" />
                            ) : (
                                <Eye className="w-4 h-4" />
                            )}
                        </button>
                    </div>
                    {errors.newPassword && (
                        <p className="text-red-500 text-xs mt-1">
                            {errors.newPassword}
                        </p>
                    )}
                </div>
                <div className="space-y-1.5">
                    <label className={`block text-[11px] font-medium ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                        Confirm Password <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                        <Input
                            type={showConfirmPassword ? "text" : "password"}
                            placeholder="Confirm new password"
                            value={confirmPassword}
                            onChange={(e) => {
                                setConfirmPassword(e.target.value);
                                if (errors.confirmPassword)
                                    setErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                            }}
                            className={`pr-12 ${isDark ? 'bg-gray-800 border-gray-600 text-white' : 'bg-gray-50 border-gray-300 text-gray-900'} transition-all`}
                        />
                        <button
                            type="button"
                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                            className={`absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors ${isDark ? 'text-gray-400 hover:text-gray-300' : 'text-gray-500 hover:text-gray-700'}`}
                        >
                            {showConfirmPassword ? (
                                <EyeOff className="w-4 h-4" />
                            ) : (
                                <Eye className="w-4 h-4" />
                            )}
                        </button>
                    </div>
                    {errors.confirmPassword && (
                        <p className="text-red-500 text-xs mt-1">
                            {errors.confirmPassword}
                        </p>
                    )}
                </div>
                <div className="flex flex-col sm:flex-row gap-3 pt-4">
                    <Button
                        variant="outline"
                        onClick={handleCancel}
                        disabled={isUpdating}
                        className={`h-9 px-4 text-xs ${isDark ? 'border-gray-600 text-gray-300 hover:bg-gray-800' : 'border-gray-300 text-gray-700 hover:bg-gray-50'}`}
                    >
                        Cancel
                    </Button>
                    <Button
                        className="bg-[#00437A] hover:bg-[#003366] text-white h-9 px-4 text-xs"
                        onClick={handlePasswordUpdate}
                        disabled={isUpdating}
                    >
                        {isUpdating ? "Updating..." : "Update Password"}
                    </Button>
                </div>
            </div>
        </div>
    );
};

export default ForgetPassword;