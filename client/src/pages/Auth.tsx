import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Mail, Lock, Loader2, AlertCircle, User, Building, Phone } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from "sonner";
import axios from "axios";
import { useTheme } from '@/components/ui/themeProvider';
import { validateLogin, validateSignUp, validateForgotPassword } from '@/utils/auth.validation';

interface LoginFormData {
  email: string;
  password: string;
  rememberMe: boolean;
}

interface SignUpFormData {
  firstName: string;
  lastName: string;
  company: string;
  email: string;
  password: string;
  confirmPassword: string;
  phn_number: string;
}

interface ForgotPasswordFormData {
  email: string;
}

interface ValidationErrors {
  email?: string;
  password?: string;
  confirmPassword?: string;
  firstName?: string;
  lastName?: string;
  company?: string;
  general?: string;
  phn_number?: string;
}

const Auth: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [rateLimitMessage, setRateLimitMessage] = useState('');
  const [showCaptcha, setShowCaptcha] = useState(false);
  const [csrfToken] = useState(() => Math.random().toString(36).substring(2, 15));
  const [authMode, setAuthMode] = useState<'login' | 'signup' | 'forgot'>('login');
  const { theme } = useTheme();

  const [loginData, setLoginData] = useState<LoginFormData>({
    email: '',
    password: '',
    rememberMe: false
  });

  const [signUpData, setSignUpData] = useState<SignUpFormData>({
    firstName: '',
    lastName: '',
    company: '',
    email: '',
    password: '',
    confirmPassword: '',
    phn_number: '',
  });

  const [forgotPasswordData, setForgotPasswordData] = useState<ForgotPasswordFormData>({
    email: ''
  });

  const [errors, setErrors] = useState<ValidationErrors>({});
  const [touched, setTouched] = useState<{ [key: string]: boolean }>({});

  const isDarkMode = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const inviteToken = params.get('acceptInvite');
    if (!inviteToken) return;

    const acceptInvitation = async () => {
      try {
        setIsSubmitting(true);
        await axios.post(`${import.meta.env.VITE_API_AUTH_URL}/auth/accept-invite`, { token: inviteToken });
        toast.success('Invitation accepted! You can now sign in with the emailed password.');
        params.delete('acceptInvite');
        const newUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}`;
        window.history.replaceState({}, '', newUrl);
        setAuthMode('login');
      } catch (err: any) {
        toast.error(err?.response?.data?.error?.message || 'Invalid or expired invitation link');
      } finally {
        setIsSubmitting(false);
      }
    };

    acceptInvitation();
  }, []);

  useEffect(() => {
    if (failedAttempts >= 5) {
      setShowCaptcha(true);
      setRateLimitMessage('Too many attempts. Please try again in 5 minutes.');
      const timer = setTimeout(() => {
        setFailedAttempts(0);
        setShowCaptcha(false);
        setRateLimitMessage('');
      }, 300000);
      return () => clearTimeout(timer);
    }
  }, [failedAttempts]);


  const validateSignUpForm = (): boolean => {
    const result = validateSignUp(signUpData);
    if (!result.success) {
      setErrors(result.errors);
      return false;
    }
    setErrors({});
    return true;
  };

  const validateLoginForm = (): boolean => {
    const result = validateLogin({ email: loginData.email, password: loginData.password });
    if (!result.success) {
      setErrors(result.errors);
      return false;
    }
    setErrors({});
    return true;
  };

  const validateForgotPasswordForm = (): boolean => {
    const result = validateForgotPassword(forgotPasswordData);
    if (!result.success) {
      setErrors(result.errors);
      return false;
    }
    setErrors({});
    return true;
  };

  const handleLoginInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target;
    setLoginData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));

    if (errors[name as keyof ValidationErrors]) {
      setErrors(prev => ({ ...prev, [name]: undefined }));
    }
  };

  const handleSignUpInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setSignUpData(prev => ({
      ...prev,
      [name]: value
    }));

    if (errors[name as keyof ValidationErrors]) {
      setErrors(prev => ({ ...prev, [name]: undefined }));
    }
  };

  const handleForgotPasswordInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setForgotPasswordData(prev => ({
      ...prev,
      [name]: value
    }));

    if (errors[name as keyof ValidationErrors]) {
      setErrors(prev => ({ ...prev, [name]: undefined }));
    }
  };

  const handleBlur = (field: string) => {
    setTouched(prev => ({ ...prev, [field]: true }));

    let result;
    if (authMode === 'signup') {
      result = validateSignUp(signUpData);
    } else if (authMode === 'login') {
      result = validateLogin({ email: loginData.email, password: loginData.password });
    } else if (authMode === 'forgot') {
      result = validateForgotPassword(forgotPasswordData);
    }

    if (result && !result.success) {
      setErrors(prev => ({ ...prev, [field]: result.errors[field] }));
    } else {
      setErrors(prev => ({ ...prev, [field]: undefined }));
    }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateLoginForm() || isSubmitting) return;

    setIsSubmitting(true);
    setErrors({});

    try {
      const success = await login(loginData.email, loginData.password);
      if (success) {
        setTimeout(() => navigate("/talksight", { replace: true }), 100);
      } else {
        setFailedAttempts(prev => prev + 1);
        setErrors({ general: 'Invalid email or password' });
      }
    } catch (error) {
      console.error('Login error:', error);
      setFailedAttempts(prev => prev + 1);
      setErrors({ general: 'An error occurred during sign in' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateSignUpForm() || isSubmitting) return;

    setIsSubmitting(true);
    setErrors({});

    const payload = {
      email: signUpData.email,
      password: signUpData.password,
      firstName: signUpData.firstName,
      lastName: signUpData.lastName,
      phn_number: signUpData.phn_number,
      company: signUpData.company,
      role: "Admin"
    };

    try {
      const res = await fetch(`${import.meta.env.VITE_API_AUTH_URL}/auth/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (!res.ok) throw new Error("Signup failed");

      toast.success('Account created successfully! Please check your email for login link.');
      setAuthMode('login');
      setSignUpData({
        firstName: '',
        lastName: '',
        company: '',
        email: '',
        password: '',
        confirmPassword: '',
        phn_number: '',
      });
    } catch (error) {
      console.error('Signup error:', error);
      toast.error('This email already exists');
      setErrors({ general: 'An error occurred during account creation' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForgotPasswordForm() || isSubmitting) return;

    setIsSubmitting(true);
    setErrors({});

    try {
      await axios.post(`${import.meta.env.VITE_API_AUTH_URL}/auth/forgot-password`, { email: forgotPasswordData.email });
      setForgotPasswordData({ email: '' });
      toast.success("Please check your email for the password reset link.");
      setAuthMode('login');
    } catch (error) {
      setErrors({ general: "User with this email does not exist." });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSSOLogin = (provider: 'google' | 'microsoft' | 'facebook' | 'apple') => {
    console.log(`SSO login with ${provider}`);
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
                src="/cxo_nexus_logo.png"
                alt="CXO Nexus"
                className="h-10 w-auto"
              />
            </div>
          </div>
          <div className="flex items-center space-x-6">
            <button
              onClick={() => {
                if (authMode === 'signup') {
                  setAuthMode('login');
                } else {
                  setAuthMode('signup');
                }
              }}
              className="text-white px-4 py-2 rounded-lg font-medium transition-all duration-200 hover:opacity-90"
              style={{ backgroundColor: '#20D8D8' }}
            >
              {authMode === 'signup' ? 'Sign in' : 'Sign up'}
            </button>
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
                  {authMode === 'forgot' ? 'Forgot Password' : authMode === 'signup' ? 'Create Your Account' : 'Login to Your Account'}
                </h1>
                <p className="text-gray-300">
                  {authMode === 'forgot'
                    ? 'Enter your email to receive a password reset link'
                    : authMode === 'signup'
                      ? 'Discover intelligent analytics — connect, visualize, and explore data with fresh updates every month'
                      : 'Connect to any database and explore dynamic dashboards, with new analytics capabilities released regularly'
                  }
                </p>
              </div>

              {rateLimitMessage && (
                <div className="mb-6 p-4 border rounded-lg flex items-center backdrop-blur-sm" 
                     style={{ backgroundColor: 'rgba(239, 68, 68, 0.2)', borderColor: 'rgba(239, 68, 68, 0.5)' }}>
                  <AlertCircle className="h-5 w-5 mr-3 flex-shrink-0" style={{ color: '#FCA5A5' }} />
                  <p className="text-sm" style={{ color: '#FCA5A5' }}>{rateLimitMessage}</p>
                </div>
              )}

              {errors.general && (
                <div className="mb-6 p-4 border rounded-lg flex items-center backdrop-blur-sm" role="alert"
                     style={{ backgroundColor: 'rgba(239, 68, 68, 0.2)', borderColor: 'rgba(239, 68, 68, 0.5)' }}>
                  <AlertCircle className="h-5 w-5 mr-3 flex-shrink-0" style={{ color: '#FCA5A5' }} />
                  <p className="text-sm" style={{ color: '#FCA5A5' }}>{errors.general}</p>
                </div>
              )}

              <form onSubmit={authMode === 'forgot' ? handleForgotPassword : authMode === 'signup' ? handleSignUp : handleSignIn} className="space-y-5" noValidate>
                <input type="hidden" name="csrf_token" value={csrfToken} />

                {authMode === 'signup' && (
                  <>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="firstName" className="block text-sm font-medium mb-2 text-gray-200">
                          First Name
                        </label>
                        <div className="relative">
                          <User className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5" 
                                style={{ color: '#20D8D8' }} />
                          <input
                            id="firstName"
                            name="firstName"
                            type="text"
                            required
                            value={signUpData.firstName}
                            onChange={handleSignUpInputChange}
                            onBlur={() => handleBlur('firstName')}
                            disabled={isSubmitting}
                            className={`w-full pl-10 pr-4 py-3 border rounded-xl text-white placeholder-gray-400 focus:outline-none transition-all backdrop-blur-sm ${isSubmitting ? 'opacity-50 cursor-not-allowed' : ''}`}
                            style={{
                              backgroundColor: 'rgba(11, 19, 43, 0.5)',
                              borderColor: errors.firstName ? '#EF4444' : 'rgba(32, 216, 216, 0.3)',
                              ...(errors.firstName ? {} : {
                                ':focus': {
                                  borderColor: '#20D8D8',
                                  boxShadow: '0 0 0 2px rgba(32, 216, 216, 0.2)'
                                }
                              })
                            }}
                            placeholder="First Name"
                          />
                        </div>
                        {errors.firstName && (
                          <p className="mt-2 text-sm flex items-center" style={{ color: '#FCA5A5' }}>
                            <AlertCircle className="h-4 w-4 mr-1" />
                            {errors.firstName}
                          </p>
                        )}
                      </div>

                      <div>
                        <label htmlFor="lastName" className="block text-sm font-medium mb-2 text-gray-200">
                          Last Name
                        </label>
                        <div className="relative">
                          <User className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5" 
                                style={{ color: '#20D8D8' }} />
                          <input
                            id="lastName"
                            name="lastName"
                            type="text"
                            required
                            value={signUpData.lastName}
                            onChange={handleSignUpInputChange}
                            onBlur={() => handleBlur('lastName')}
                            disabled={isSubmitting}
                            className={`w-full pl-10 pr-4 py-3 border rounded-xl text-white placeholder-gray-400 focus:outline-none transition-all backdrop-blur-sm ${isSubmitting ? 'opacity-50 cursor-not-allowed' : ''}`}
                            style={{
                              backgroundColor: 'rgba(11, 19, 43, 0.5)',
                              borderColor: errors.lastName ? '#EF4444' : 'rgba(32, 216, 216, 0.3)'
                            }}
                            placeholder="Last Name"
                          />
                        </div>
                        {errors.lastName && (
                          <p className="mt-2 text-sm flex items-center" style={{ color: '#FCA5A5' }}>
                            <AlertCircle className="h-4 w-4 mr-1" />
                            {errors.lastName}
                          </p>
                        )}
                      </div>
                    </div>
                    <div>
                      <label htmlFor="phn_number" className="block text-sm font-medium mb-2 text-gray-200">
                        Phone Number
                      </label>
                      <div className="relative">
                        <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5" 
                               style={{ color: '#20D8D8' }} />
                        <input
                          id="phn_number"
                          name="phn_number"
                          type="text"
                          required
                          value={signUpData.phn_number}
                          onChange={handleSignUpInputChange}
                          disabled={isSubmitting}
                          className={`w-full pl-10 pr-4 py-3 border rounded-xl text-white placeholder-gray-400 focus:outline-none transition-all backdrop-blur-sm ${isSubmitting ? 'opacity-50 cursor-not-allowed' : ''}`}
                          style={{
                            backgroundColor: 'rgba(11, 19, 43, 0.5)',
                            borderColor: errors.phn_number ? '#EF4444' : 'rgba(32, 216, 216, 0.3)'
                          }}
                          placeholder="+91 9876543210"
                          onBlur={() => handleBlur('phn_number')}
                        />
                      </div>
                      {errors.phn_number && (
                        <p className="mt-2 text-sm flex items-center" style={{ color: '#FCA5A5' }}>
                          <AlertCircle className="h-4 w-4 mr-1" />
                          {errors.phn_number}
                        </p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="company" className="block text-sm font-medium mb-2 text-gray-200">
                        Company
                      </label>
                      <div className="relative">
                        <Building className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5" 
                                  style={{ color: '#20D8D8' }} />
                        <input
                          id="company"
                          name="company"
                          type="text"
                          required
                          value={signUpData.company}
                          onChange={handleSignUpInputChange}
                          onBlur={() => handleBlur('company')}
                          disabled={isSubmitting}
                          className={`w-full pl-10 pr-4 py-3 border rounded-xl text-white placeholder-gray-400 focus:outline-none transition-all backdrop-blur-sm ${isSubmitting ? 'opacity-50 cursor-not-allowed' : ''}`}
                          style={{
                            backgroundColor: 'rgba(11, 19, 43, 0.5)',
                            borderColor: errors.company ? '#EF4444' : 'rgba(32, 216, 216, 0.3)'
                          }}
                          placeholder="Your Company"
                        />
                      </div>
                      {errors.company && (
                        <p className="mt-2 text-sm flex items-center" style={{ color: '#FCA5A5' }}>
                          <AlertCircle className="h-4 w-4 mr-1" />
                          {errors.company}
                        </p>
                      )}
                    </div>
                  </>
                )}

                {(authMode === 'login' || authMode === 'signup' || authMode === 'forgot') && (
                  <div>
                    <label htmlFor="email" className="text-sm font-medium mb-2 text-gray-200 flex items-center">
                      {authMode === 'login' ? 'Email address' : 'Email address'}
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5" 
                            style={{ color: '#20D8D8' }} />
                      <input
                        id="email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        required
                        value={authMode === 'forgot' ? forgotPasswordData.email : authMode === 'signup' ? signUpData.email : loginData.email}
                        onChange={authMode === 'forgot' ? handleForgotPasswordInputChange : authMode === 'signup' ? handleSignUpInputChange : handleLoginInputChange}
                        onBlur={() => handleBlur('email')}
                        disabled={isSubmitting}
                        className={`w-full pl-10 pr-4 py-3 border rounded-xl text-white placeholder-gray-400 focus:outline-none transition-all backdrop-blur-sm ${isSubmitting ? 'opacity-50 cursor-not-allowed' : ''}`}
                        style={{
                          backgroundColor: 'rgba(11, 19, 43, 0.5)',
                          borderColor: errors.email ? '#EF4444' : 'rgba(32, 216, 216, 0.3)'
                        }}
                        placeholder={authMode === 'login' ? 'Email address' : 'you@company.com'}
                        aria-invalid={errors.email ? 'true' : 'false'}
                        aria-describedby={errors.email ? 'email-error' : undefined}
                      />
                    </div>
                    {errors.email && (
                      <p id="email-error" className="mt-2 text-sm flex items-center" style={{ color: '#FCA5A5' }}>
                        <AlertCircle className="h-4 w-4 mr-1" />
                        {errors.email}
                      </p>
                    )}
                  </div>
                )}

                {(authMode === 'login' || authMode === 'signup') && (
                  <div>
                    <label htmlFor="password" className="block text-sm font-medium mb-2 text-gray-200">
                      {authMode === 'login' ? 'Password' : 'Password'}
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5" 
                            style={{ color: '#20D8D8' }} />
                      <input
                        id="password"
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
                        required
                        value={authMode === 'signup' ? signUpData.password : loginData.password}
                        onChange={authMode === 'signup' ? handleSignUpInputChange : handleLoginInputChange}
                        onBlur={() => handleBlur('password')}
                        disabled={isSubmitting}
                        className={`w-full pl-10 pr-12 py-3 border rounded-xl text-white placeholder-gray-400 focus:outline-none transition-all backdrop-blur-sm ${isSubmitting ? 'opacity-50 cursor-not-allowed' : ''}`}
                        style={{
                          backgroundColor: 'rgba(11, 19, 43, 0.5)',
                          borderColor: errors.password ? '#EF4444' : 'rgba(32, 216, 216, 0.3)'
                        }}
                        placeholder="••••••••"
                        aria-invalid={errors.password ? 'true' : 'false'}
                        aria-describedby={errors.password ? 'password-error' : undefined}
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
                    {errors.password && (
                      <p id="password-error" className="mt-2 text-sm flex items-center" style={{ color: '#FCA5A5' }}>
                        <AlertCircle className="h-4 w-4 mr-1" />
                        {errors.password}
                      </p>
                    )}
                  </div>
                )}

                {authMode === 'signup' && (
                  <div>
                    <label htmlFor="confirmPassword" className="block text-sm font-medium mb-2 text-gray-200">
                      Confirm Password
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
                        value={signUpData.confirmPassword}
                        onChange={handleSignUpInputChange}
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
                )}

                {authMode === 'login' && (
                  <div className="flex items-end justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('forgot');
                        setErrors({});
                        setTouched({});
                      }}
                      className="text-sm font-medium hover:opacity-80 transition-opacity"
                      style={{ color: '#20D8D8' }}
                    >
                      Forgot password?
                    </button>
                  </div>
                )}

                {authMode === 'forgot' && (
                  <div className="flex items-end justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('login');
                        setErrors({});
                        setTouched({});
                        setForgotPasswordData({ email: '' });
                      }}
                      className="text-sm font-medium hover:opacity-80 transition-opacity"
                      style={{ color: '#20D8D8' }}
                    >
                      Back to login
                    </button>
                  </div>
                )}

                {authMode === 'signup' && (
                  <p className="text-xs text-gray-400 text-center">
                    By creating an account, you agree to our{' '}
                    <Link to="/terms" className="hover:opacity-80 transition-opacity" style={{ color: '#20D8D8' }}>
                      Terms of Service
                    </Link>
                    {' '}and{' '}
                    <Link to="/privacy" className="hover:opacity-80 transition-opacity" style={{ color: '#20D8D8' }}>
                      Privacy Policy
                    </Link>
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting || showCaptcha}
                  className="w-full text-white py-3 px-4 rounded-xl font-semibold transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center relative overflow-hidden hover:opacity-90"
                  style={{ backgroundColor: '#20D8D8' }}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="animate-spin h-5 w-5 mr-2" />
                      {authMode === 'forgot' ? 'Sending...' : authMode === 'signup' ? 'Creating account...' : 'Signing in...'}
                    </>
                  ) : (
                    <>
                      {authMode === 'forgot' ? 'Send Reset Link' : authMode === 'signup' ? 'Create Account' : 'Login to Your Account'}
                    </>
                  )}
                </button>
              </form>

              <div className="mt-6 text-center">
                <p className="text-sm text-gray-400">
                  {authMode === 'forgot' ? (
                    <>
                      Back to{' '}
                      <button
                        onClick={() => {
                          setAuthMode('login');
                          setErrors({});
                          setTouched({});
                          setForgotPasswordData({ email: '' });
                        }}
                        className="font-medium hover:opacity-80 transition-opacity"
                        style={{ color: '#20D8D8' }}
                      >
                        Sign In
                      </button>
                    </>
                  ) : authMode === 'signup' ? (
                    <>
                      Already have an account?{' '}
                      <button
                        onClick={() => {
                          setAuthMode('login');
                          setErrors({});
                          setTouched({});
                        }}
                        className="font-medium hover:opacity-80 transition-opacity"
                        style={{ color: '#20D8D8' }}
                      >
                        Sign In
                      </button>
                    </>
                  ) : (
                    <>
                      Don't have an account?{' '}
                      <button
                        onClick={() => {
                          setAuthMode('signup');
                          setErrors({});
                          setTouched({});
                        }}
                        className="font-medium hover:opacity-80 transition-opacity"
                        style={{ color: '#20D8D8' }}
                      >
                        Create account
                      </button>
                    </>
                  )}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Auth;