import React, { useState, useEffect } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useNavigate, } from "react-router-dom";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import { Moon, Sun, UserCircleIcon } from "lucide-react";
import ProtectedRoute from "@/components/ProtectedRoute";
import Auth from "./pages/Auth";
import NotFound from "./pages/NotFound";
import { useTheme, ThemeProvider } from "@/components/ui/themeProvider";
import { useAuth } from "./contexts/AuthContext";
import ForgotPassword from "./pages/ForgotPassword";
import RequestReset from "./pages/RequestReset";
import Settings from "./components/Setting";
import ContactUs from "./components/ContactUs";
import UpgradeSubscription from "./components/ui/UpgradeSubscription";
import MainTalkSight from "./components/MainTalkSight";
import MainDynamicDashboard from "./components/MainDynamicDashboard";
import MainCustomTalks from "./components/MainCustomTalks";
import MainPredictiveAnalysis from "./components/MainPredictiveAnalysis";
import DatabaseConnections from "./components/DatabaseConnections";
import UserManagement from "./components/UserManagement";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import TermsOfService from "./pages/TermsOfService";
import ContactPage from "./pages/ContactPage";

const queryClient = new QueryClient();

const MainLayout = ({ children }: { children: React.ReactNode }) => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const { theme, setTheme } = useTheme();
  const { user, subscription }: any = useAuth();
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleUserClick = () => {
    navigate("/settings");
  };

  const remainingMinutes = subscription?.total_minutes ?? 0;

  const getMinutesColorClass = () => {
    if (remainingMinutes <= 0) {
      return "bg-red-100 text-red-600 dark:bg-red-900/50 dark:text-red-400";
    } else if (remainingMinutes <= 5) {
      return "bg-red-100 text-red-600 dark:bg-red-900/50 dark:text-red-400";
    } else {
      return "bg-green-100 text-green-600 dark:bg-green-900/50 dark:text-green-400";
    }
  };
  const getResolvedTheme = () => {
    if (theme === "system") {
      return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
    return theme;
  };

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full">
        <AppSidebar open={isSidebarOpen} onOpenChange={setIsSidebarOpen} />

        <div className="flex-1 flex flex-col min-h-screen w-full">
          <header
            className={`sticky top-0 z-50 flex h-16 shrink-0 items-center gap-2 border-b px-4 justify-between transition-colors duration-300 ${getResolvedTheme() === 'dark'
              ? 'bg-black backdrop-blur-sm border border-gray-700/50'
              : 'bg-white border-gray-200'
              }`}
            style={{ zoom: window.innerWidth < 640 ? '0.9' : '1' }}
          >
            <button
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className={`inline-flex items-center justify-center rounded-md p-2 transition-colors ${getResolvedTheme() === 'dark' ? 'hover:bg-gray-800 hover:text-gray-200' : 'hover:bg-gray-100 hover:text-gray-900'}`}
            >
              <SidebarTrigger />
              <span className="sr-only">Toggle Sidebar</span>
            </button>
            <div className="flex items-center gap-4 overflow-hidden">
              {isLoading ? (
                <span className="text-sm text-slate-500 dark:text-slate-400">
                  Loading...
                </span>
              ) : error ? (
                <span className="text-sm text-red-600">{error}</span>
              ) : (
                // <div className="flex gap-2 overflow-hidden">
                //   <span
                //     className={`text-xs font-medium px-2 py-1 rounded-full whitespace-nowrap ${getMinutesColorClass()}`}
                //   >
                //     <span className="hidden sm:inline">Minutes Remaining: </span><span className="sm:hidden">Min: </span>{remainingMinutes !== undefined ? remainingMinutes : '0'}
                //     {remainingMinutes <= 0 && (
                //       <span className="ml-2 inline-block">
                //         <a
                //           href="/upgrade-subscription"
                //           className="underline hover:text-red-800 dark:hover:text-red-300"
                //         >
                //           <span className="sm:hidden">Upgrade</span>
                //           <span className="hidden sm:inline">Upgrade</span>
                //         </a>
                //       </span>
                //     )}
                //   </span>
                // </div>
                ""
              )}
              <div className="relative">
                <button
                  onClick={() => setTheme(getResolvedTheme() === "dark" ? "light" : "dark")}
                  className={`p-2 rounded-full transition-colors ${getResolvedTheme() === 'dark' ? 'bg-gray-800 hover:bg-gray-700' : 'bg-gray-100 hover:bg-gray-200'}`}
                >
                  {getResolvedTheme() === "dark" ? (
                    <Sun className={`h-5 w-5 ${getResolvedTheme() === 'dark' ? 'text-white' : 'text-gray-700'}`} />
                  ) : (
                    <Moon className="h-5 w-5 text-gray-700" />
                  )}
                  <span className="sr-only">Toggle theme</span>
                </button>
              </div>
              <div
                onClick={handleUserClick}
                className={`flex items-center gap-2 cursor-pointer px-2 py-1 rounded transition ${getResolvedTheme() === 'dark' ? 'hover:bg-gray-800' : 'hover:bg-gray-100'}`}
              >
                <UserCircleIcon className={`h-6 w-6 ${getResolvedTheme() === 'dark' ? 'text-gray-200' : 'text-gray-800'}`} />
                <div className="flex items-center gap-2">
                  <div className={`text-sm font-semibold max-w-[80px] sm:max-w-none ${getResolvedTheme() === 'dark' ? 'text-gray-200' : 'text-gray-800'}`}>
                    <div className="sm:hidden text-xs leading-tight">
                      <div className="truncate">{user?.first_name}</div>
                      <div className="truncate">{user?.last_name}</div>
                    </div>
                    <span className="hidden sm:inline truncate">
                      {user?.first_name} {user?.last_name}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </header>

          <main className="flex-1 flex flex-col min-h-0">
            {children}
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
};

const App = () => (
  <ThemeProvider>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route path="/auth" element={<Auth />} />
            <Route path="/email" element={<RequestReset />} />
            <Route path="/contact-us" element={<ContactPage />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/" element={<Navigate to="/talksight" replace />} />
            <Route
              path="/talksight"
              element={
                <ProtectedRoute>
                  <MainLayout>
                    <MainTalkSight />
                  </MainLayout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/dynamic-dashboard"
              element={
                <ProtectedRoute>
                  <MainLayout>
                    <MainDynamicDashboard />
                  </MainLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/custom-talks"
              element={
                <ProtectedRoute>
                  <MainLayout>
                    <MainCustomTalks />
                  </MainLayout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/predictive-analysis"
              element={
                <ProtectedRoute>
                  <MainLayout>
                    <MainPredictiveAnalysis />
                  </MainLayout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/data-connections"
              element={
                <ProtectedRoute>
                  <MainLayout>
                    <DatabaseConnections />
                  </MainLayout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/settings"
              element={
                <ProtectedRoute>
                  <MainLayout>
                    <Settings />
                  </MainLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/upgrade-subscription"
              element={
                <ProtectedRoute>
                  <MainLayout>
                    <UpgradeSubscription />
                  </MainLayout>
                </ProtectedRoute>
              }
            />
            <Route path="/privacy" element={<PrivacyPolicy />} />
            <Route path="/terms" element={<TermsOfService />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  </ThemeProvider>
);

export default App;
