import React, { useState, useEffect } from "react";
import { useSearchParams, useNavigate, Link } from "react-router-dom";
import { Eye, EyeOff, Lock, Loader2, AlertCircle } from "lucide-react";
import axios from "axios";
import { toast } from "sonner";
import logoImg from '/cxo_nexus_logo.png';

interface ValidationErrors {
    newPassword?: string;
    confirmPassword?: string;
    general?: string;
}

const ForgotPassword: React.FC = () => {
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errors, setErrors] = useState<ValidationErrors>({});
    const [touched, setTouched] = useState<{ [key: string]: boolean }>({});
    const [searchParams] = useSearchParams();
    const email = searchParams.get("email");
    const navigate = useNavigate();
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [csrfToken] = useState(() => Math.random().toString(36).substring(2, 15));

    const validatePassword = (password: string): string | undefined => {
        if (!password) return 'Password is required';
        if (password.length < 6) return 'Password must be at least 6 characters';
        return undefined;
    };

    const validateForm = (): boolean => {
        const newErrors: ValidationErrors = {};

        const passwordError = validatePassword(newPassword);
        if (passwordError) newErrors.newPassword = passwordError;

        if (!confirmPassword) {
            newErrors.confirmPassword = 'Please confirm your password';
        } else if (newPassword !== confirmPassword) {
            newErrors.confirmPassword = 'Passwords do not match';
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleInputChange = (field: 'newPassword' | 'confirmPassword') => (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value;
        if (field === 'newPassword') {
            setNewPassword(value);
        } else {
            setConfirmPassword(value);
        }

        if (errors[field]) {
            setErrors(prev => ({ ...prev, [field]: undefined }));
        }
    };

    const handleBlur = (field: string) => {
        setTouched(prev => ({ ...prev, [field]: true }));

        if (field === 'newPassword') {
            const error = validatePassword(newPassword);
            setErrors(prev => ({ ...prev, newPassword: error }));
        } else if (field === 'confirmPassword' && confirmPassword) {
            const error = newPassword !== confirmPassword ? 'Passwords do not match' : undefined;
            setErrors(prev => ({ ...prev, confirmPassword: error }));
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!validateForm() || isSubmitting) return;

        setIsSubmitting(true);
        setErrors({});
        try {
            const response = await axios.post(`${import.meta.env.VITE_API_AUTH_URL}/auth/reset-password`, {
                email,
                newPassword,
            });
            if (response.status === 200) {
                toast.success("Your password has been successfully reset.");
                navigate("/auth");
            } else {
                throw new Error("Invalid or expired email.");
            }
        } catch (error) {
            console.error('Reset password error:', error);
            setErrors({ general: "Failed to reset password. Please try again." });
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen relative overflow-hidden" style={{ backgroundColor: '#0B132B' }}>
            <div className="absolute inset-0">
                <div className="absolute top-0 right-0 w-96 h-96 rounded-full mix-blend-screen filter blur-3xl opacity-20"
                    style={{ backgroundColor: '#20D8D8' }}></div>
                <div className="absolute top-0 left-0 w-96 h-96 rounded-full mix-blend-screen filter blur-3xl opacity-15"
                    style={{ backgroundColor: '#20D8D8' }}></div>
                <div className="absolute bottom-0 left-1/2 w-96 h-96 rounded-full mix-blend-screen filter blur-3xl opacity-20"
                    style={{ backgroundColor: '#20D8D8' }}></div>
                <div className="absolute inset-0" style={{
                    backgroundImage: `linear-gradient(rgba(32, 216, 216, 0.03) 1px, transparent 1px),
                                     linear-gradient(90deg, rgba(32, 216, 216, 0.03) 1px, transparent 1px)`,
                    backgroundSize: '50px 50px'
                }}></div>
            </div>
            <header className="relative z-10 border-b backdrop-blur-md"
                style={{ borderColor: 'rgba(32, 216, 216, 0.2)', backgroundColor: 'rgba(11, 19, 43, 0.8)' }}>
                <div className="flex items-center justify-between px-4 sm:px-6 lg:px-8 py-3">
                    <div className="flex items-center space-x-3">
                        <div className="flex items-center">
                            <img
                                src={logoImg}
                                alt="CXO Nexus"
                                className="h-10 w-auto"
                            />
                        </div>
                    </div>
                </div>
            </header>
            <div className="relative z-10 flex min-h-[calc(100vh-64px)] items-center justify-center px-4 sm:px-6 lg:px-8 py-12">
                <div className="w-full max-w-md">
                    {Object.keys(errors).length > 0 && (
                        <div role="alert" aria-live="polite" className="sr-only">
                            There are {Object.keys(errors).length} errors in the form. Please review and correct them.
                        </div>
                    )}
                    <div className="backdrop-blur-xl rounded-3xl shadow-2xl p-8 relative overflow-hidden"
                        style={{
                            backgroundColor: 'rgba(11, 19, 43, 0.7)',
                            borderWidth: '1px',
                            borderStyle: 'solid',
                            borderColor: 'rgba(32, 216, 216, 0.3)'
                        }}>
                        <div className="absolute inset-0 pointer-events-none"
                            style={{
                                background: 'linear-gradient(135deg, rgba(32, 216, 216, 0.05) 0%, transparent 100%)'
                            }}></div>
                        <div className="relative z-10">
                            <div className="mb-8">
                                <h1 className="text-3xl font-bold mb-2" style={{ color: '#20D8D8' }}>
                                    Reset Your Password
                                </h1>
                                <p className="text-gray-300">
                                    Enter your new password to secure your account
                                </p>
                            </div>
                            {errors.general && (
                                <div className="mb-6 p-4 border rounded-lg flex items-center backdrop-blur-sm" role="alert"
                                    style={{ backgroundColor: 'rgba(239, 68, 68, 0.2)', borderColor: 'rgba(239, 68, 68, 0.5)' }}>
                                    <AlertCircle className="h-5 w-5 mr-3 flex-shrink-0" style={{ color: '#FCA5A5' }} />
                                    <p className="text-sm" style={{ color: '#FCA5A5' }}>{errors.general}</p>
                                </div>
                            )}
                            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                                <input type="hidden" name="csrf_token" value={csrfToken} />
                                <div>
                                    <label htmlFor="newPassword" className="block text-sm font-medium mb-2 text-gray-200">
                                        New Password
                                    </label>
                                    <div className="relative">
                                        <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5"
                                            style={{ color: '#20D8D8' }} />
                                        <input
                                            id="newPassword"
                                            name="newPassword"
                                            type={showPassword ? 'text' : 'password'}
                                            autoComplete="new-password"
                                            required
                                            value={newPassword}
                                            onChange={handleInputChange('newPassword')}
                                            onBlur={() => handleBlur('newPassword')}
                                            disabled={isSubmitting}
                                            className={`w-full pl-10 pr-12 py-3 border rounded-xl text-white placeholder-gray-400 focus:outline-none transition-all backdrop-blur-sm ${isSubmitting ? 'opacity-50 cursor-not-allowed' : ''}`}
                                            style={{
                                                backgroundColor: 'rgba(11, 19, 43, 0.5)',
                                                borderColor: errors.newPassword ? '#EF4444' : 'rgba(32, 216, 216, 0.3)'
                                            }}
                                            placeholder="••••••••"
                                            aria-invalid={errors.newPassword ? 'true' : 'false'}
                                            aria-describedby={errors.newPassword ? 'new-password-error' : undefined}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword(!showPassword)}
                                            disabled={isSubmitting}
                                            className="absolute right-3 top-1/2 transform -translate-y-1/2 transition-colors"
                                            style={{ color: '#20D8D8' }}
                                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                                        >
                                            {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                                        </button>
                                    </div>
                                    {errors.newPassword && (
                                        <p id="new-password-error" className="mt-2 text-sm flex items-center" style={{ color: '#FCA5A5' }}>
                                            <AlertCircle className="h-4 w-4 mr-1" />
                                            {errors.newPassword}
                                        </p>
                                    )}
                                </div>
                                <div>
                                    <label htmlFor="confirmPassword" className="block text-sm font-medium mb-2 text-gray-200">
                                        Confirm New Password
                                    </label>
                                    <div className="relative">
                                        <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5"
                                            style={{ color: '#20D8D8' }} />
                                        <input
                                            id="confirmPassword"
                                            name="confirmPassword"
                                            type={showConfirmPassword ? 'text' : 'password'}
                                            autoComplete="new-password"
                                            required
                                            value={confirmPassword}
                                            onChange={handleInputChange('confirmPassword')}
                                            onBlur={() => handleBlur('confirmPassword')}
                                            disabled={isSubmitting}
                                            className={`w-full pl-10 pr-12 py-3 border rounded-xl text-white placeholder-gray-400 focus:outline-none transition-all backdrop-blur-sm ${isSubmitting ? 'opacity-50 cursor-not-allowed' : ''}`}
                                            style={{
                                                backgroundColor: 'rgba(11, 19, 43, 0.5)',
                                                borderColor: errors.confirmPassword ? '#EF4444' : 'rgba(32, 216, 216, 0.3)'
                                            }}
                                            placeholder="••••••••"
                                            aria-invalid={errors.confirmPassword ? 'true' : 'false'}
                                            aria-describedby={errors.confirmPassword ? 'confirm-password-error' : undefined}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                            disabled={isSubmitting}
                                            className="absolute right-3 top-1/2 transform -translate-y-1/2 transition-colors"
                                            style={{ color: '#20D8D8' }}
                                            aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                                        >
                                            {showConfirmPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                                        </button>
                                    </div>
                                    {errors.confirmPassword && (
                                        <p id="confirm-password-error" className="mt-2 text-sm flex items-center" style={{ color: '#FCA5A5' }}>
                                            <AlertCircle className="h-4 w-4 mr-1" />
                                            {errors.confirmPassword}
                                        </p>
                                    )}
                                </div>
                                <div className="flex items-end justify-end">
                                    <button
                                        type="button"
                                        onClick={() => navigate("/auth")}
                                        className="text-sm font-medium hover:opacity-80 transition-opacity"
                                        style={{ color: '#20D8D8' }}
                                    >
                                        Back to login
                                    </button>
                                </div>
                                <button
                                    type="submit"
                                    disabled={isSubmitting}
                                    className="w-full text-white py-3 px-4 rounded-xl font-semibold transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center relative overflow-hidden hover:opacity-90"
                                    style={{ backgroundColor: '#20D8D8' }}
                                >
                                    {isSubmitting ? (
                                        <>
                                            <Loader2 className="animate-spin h-5 w-5 mr-2" />
                                            Resetting password...
                                        </>
                                    ) : (
                                        "Reset Password"
                                    )}
                                </button>
                            </form>
                            <div className="mt-6 text-center">
                                <p className="text-sm text-gray-400">
                                    Remember your password?{' '}
                                    <button
                                        onClick={() => navigate("/auth")}
                                        className="font-medium hover:opacity-80 transition-opacity"
                                        style={{ color: '#20D8D8' }}
                                    >
                                        Sign In
                                    </button>
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ForgotPassword;