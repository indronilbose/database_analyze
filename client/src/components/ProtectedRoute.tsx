import React, { useState, useEffect } from 'react';
import { Navigate } from 'react-router-dom';

// Decode JWT to check expiration
const decodeToken = (token: string): { exp: number } | null => {
  try {
    const payload = JSON.parse(atob(token.split(".")[1]));
    return { exp: payload.exp };
  } catch (error) {
    console.error("Error decoding token:", error);
    return null;
  }
};

interface ProtectedRouteProps {
  children: React.ReactNode;
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    const checkToken = () => {
      const token = localStorage.getItem("authToken");
      // console.log("ProtectedRoute - token:", token); // Debug

      if (!token) {
        setIsAuthenticated(false);
        setIsLoading(false);
        return;
      }

      const decoded = decodeToken(token);
      if (!decoded || decoded.exp * 1000 < Date.now()) {
        console.log("Token expired or invalid");
        localStorage.removeItem("authToken");
        setIsAuthenticated(false);
        setIsLoading(false);
        return;
      }

      setIsAuthenticated(true);
      setIsLoading(false);
    };

    checkToken();
  }, []);

  if (isLoading) {
    return <div>Loading...</div>;
  }

  if (!isAuthenticated) {
    return <Navigate to="/auth" replace />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;