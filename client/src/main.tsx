
import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { AuthProvider } from './contexts/AuthContext.tsx';
import { DatabaseSelectionProvider } from './contexts/DatabaseSelectionContext.tsx';

createRoot(document.getElementById("root")!).render(
     <AuthProvider>
          <DatabaseSelectionProvider>
               <App />
          </DatabaseSelectionProvider>
     </AuthProvider>
);
