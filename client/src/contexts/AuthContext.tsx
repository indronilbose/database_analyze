import React, { createContext, useState, useContext, useEffect } from 'react';
import { toast } from 'sonner';
import axios from "axios";

type Subscription = {
  id: string;
  user_id: string;
  total_minutes: number;
  used_minutes: number;
  status: string;
  start_date: string;
  end_date?: string;
  created_at: string;
  updated_at: string;
};

type User = {
  id: string;
  firstName: string;
  lastName: string;
  userHotel: string | null;
  email: string;
  role: string;
};

type AuthContextType = {
  user: User | null;
  subscription: Subscription | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => void;
  updateUser: (updatedUser: Partial<User>) => void;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const decodeToken = (token: string): { exp: number } | null => {
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return { exp: payload.exp };
  } catch (error) {
    console.error('Error decoding token:', error);
    return null;
  }
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const API_URL = import.meta.env.VITE_API_AUTH_URL;

  useEffect(() => {
    const restoreSession = () => {
      const token = localStorage.getItem('authToken');
      const storedUser = localStorage.getItem('userData');
      const storedSubscription = localStorage.getItem('subscriptionData');

      if (!token || !storedUser) {
        setIsLoading(false);
        return;
      }

      const decoded = decodeToken(token);
      if (!decoded || decoded.exp * 1000 < Date.now()) {
        console.log('Token expired or invalid');
        localStorage.removeItem('authToken');
        localStorage.removeItem('userData');
        localStorage.removeItem('subscriptionData');
        setIsLoading(false);
        return;
      }

      setUser(JSON.parse(storedUser));
      if (storedSubscription && storedSubscription != 'undefined') {
        setSubscription(JSON.parse(storedSubscription));
      }
      setIsLoading(false);
    };

    restoreSession();
  }, []);

  const login = async (email: string, password: string): Promise<boolean> => {
    setIsLoading(true);
    try {
      const response = await axios.post(`${API_URL}/auth/signin`, { email, password });

      const { accessToken, refreshToken, user: userData, subscription } = response.data;

      if (!userData || !accessToken) {
        toast.error('Invalid login response');
        return false;
      }

      setUser(userData);
      setSubscription(subscription);

      localStorage.setItem('authToken', accessToken);
      localStorage.setItem('refreshToken', refreshToken);
      localStorage.setItem('userData', JSON.stringify(userData));
      localStorage.setItem('subscriptionData', JSON.stringify(subscription));

      setSession(accessToken, refreshToken);

      toast.success('Login successful!');
      return true;
    } catch (error: any) {
      console.error('Login error:', error?.response?.data);
      toast.error(error?.response?.data?.message || 'Login failed');
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    setUser(null);
    setSubscription(null);
    localStorage.removeItem('authToken');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('userData');
    localStorage.removeItem('subscriptionData');
    localStorage.removeItem('chatId');

    toast.info('Logged out successfully');
  };

  const updateUser = (updatedUser: Partial<User>) => {
    if (!user) return;
    const newUser = { ...user, ...updatedUser };
    setUser(newUser);
    localStorage.setItem('userData', JSON.stringify(newUser));
  };

  return (
    <AuthContext.Provider value={{ user, subscription, isLoading, login, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const axiosInstance = axios.create();

export const setSession = (accessToken?: string, refreshToken?: string) => {
  if (accessToken) {
    localStorage.setItem("accessToken", accessToken);
    if (refreshToken) {
      localStorage.setItem("refreshToken", refreshToken);
    }
    axiosInstance.defaults.headers.common.Authorization = `Bearer ${accessToken}`;
  } else {
    localStorage.removeItem("accessToken");
    localStorage.removeItem("refreshToken");
    delete axiosInstance.defaults.headers.common.Authorization;
  }
};

axiosInstance.interceptors.request.use((config) => {
  const token = localStorage.getItem("accessToken");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});