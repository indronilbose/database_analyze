import { Button } from '@/components/ui/button';
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from '@/components/ui/sidebar';
import { useTheme } from '@/components/ui/themeProvider';
import { useAuth } from '@/contexts/AuthContext';
import { ChartColumn, LogOut, MessageCircle, Plus, Settings, Sparkles, TrendingUp, UserCircleIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ChatHistory } from './ChatHistory';
// import logoImg from '../../public/cxo_nexus_logo.png';

const menuItems = [
  { title: "TalkSight", url: "/talksight", icon: MessageCircle },
  { title: "Dynamic Dashboard", url: "/dynamic-dashboard", icon: ChartColumn },
  { title: "Predictive Analysis", url: "/predictive-analysis", icon: TrendingUp },
  { title: "Custom Talks", url: "/custom-talks", icon: Sparkles },
  // { title: "Settings", url: "/settings", icon: Settings },
];

interface AppSidebarProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  collapsible?: "icon" | "full";
}

export function AppSidebar({ open, onOpenChange }: AppSidebarProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout }: any = useAuth();
  const { theme } = useTheme();
  const { isMobile, setOpenMobile } = useSidebar();
  const [sidebarKey, setSidebarKey] = useState(0);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);

  const sidebarRef = useRef<HTMLDivElement>(null);
  const [isCollapsed, setIsCollapsed] = useState(false);

  useEffect(() => {
    const observer = new MutationObserver(() => {
      if (sidebarRef.current) {
        const collapsed = sidebarRef.current.getAttribute('data-collapsible') === 'icon';
        setIsCollapsed(collapsed);
      }
    });
    if (sidebarRef.current) {
      observer.observe(sidebarRef.current, { attributes: true });
      setIsCollapsed(sidebarRef.current.getAttribute('data-collapsible') === 'icon');
    }
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const handleChatUpdated = () => {
      setSidebarKey(prev => prev + 1);
    };
    window.addEventListener('chatUpdated', handleChatUpdated);
    return () => window.removeEventListener('chatUpdated', handleChatUpdated);
  }, []);

  const handleNavigation = (url: string) => {
    if (url === "/talksight" || url === "/dynamic-dashboard" || url === "/predictive-analysis") {
      localStorage.removeItem("chatId");
      navigate(url, { replace: true });
      setSidebarKey((prev) => prev + 1);
    } else {
      navigate(url, { replace: true });
    }
    if (isMobile) {
      setOpenMobile(false);
    }
  };

  const handleLogout = () => {
    if (onOpenChange) {
      onOpenChange(false);  // Add these 2 lines
    }
    logout();
    setTimeout(() => {
      navigate("/auth", { replace: true });
    }, 100);
  };

  const handleUserClick = () => {
    setIsUserMenuOpen((prev) => !prev);
  };

  const handleChatSelect = (chatId: string, chatType?: string) => {
    if (chatType === "dashboard") {
      navigate(`/dynamic-dashboard?chatId=${chatId}`);
    } else if (chatType === "custom_talks") {
      navigate(`/custom-talks?chatId=${chatId}`);
    } else if (chatType === "predictive_analysis") {
      navigate(`/predictive-analysis?chatId=${chatId}`);
    } else {
      navigate(`/talksight?chatId=${chatId}`);
    }
    setSidebarKey(prev => prev + 1);
    if (isMobile) {
      setOpenMobile(false);
    }
  };

  const handleNewChat = () => {
    localStorage.removeItem('chatId');
    if (location.pathname.includes("dynamic-dashboard")) {
      navigate('/dynamic-dashboard');
    } else if (location.pathname.includes("predictive-analysis")) {
      navigate('/predictive-analysis');
    } else {
      navigate('/talksight');
    }
    setSidebarKey(prev => prev + 1);
    if (isMobile) {
      setOpenMobile(false);
    }
  };

  const closeMenuOnOutsideClick = (e: MouseEvent) => {
    if (
      isUserMenuOpen &&
      sidebarRef.current &&
      !sidebarRef.current.contains(e.target as Node)
    ) {
      setIsUserMenuOpen(false);
    }
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest('.user-menu-modal')) {
        return;
      }
      if (target.closest('[data-user-trigger]')) {
        return;
      }
      if (target.closest('[data-user-trigger]')) {
        return;
      }
      if (isUserMenuOpen) {
        setIsUserMenuOpen(false);
      }
    };
    if (isUserMenuOpen) {
      setTimeout(() => {
        document.addEventListener('mousedown', handleClickOutside);
      }, 0);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isUserMenuOpen]);

  const urlParams = new URLSearchParams(location.search);
  const activeChatId = urlParams.get('chatId');
  const isDark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);

  return (
    <Sidebar
      ref={sidebarRef}
      open={open}
      onOpenChange={onOpenChange}
      collapsible="icon"
      className={`h-screen flex flex-col border-r ${isDark ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-200'}`}
    >
      <SidebarHeader
        className={`p-3 flex-shrink-0 border-b ${isDark ? 'border-gray-700' : 'border-gray-200'}`}
      >
        <div className={`flex items-center ${isCollapsed ? 'justify-center' : 'justify-start'}`}>
          <div className="flex items-center">
            {isCollapsed ? (
              <div className="w-10 h-10 flex items-center justify-center overflow-hidden">
                <img
                  src="/cn_logo.png"
                  alt="CN Logo"
                  className="max-w-full max-h-full object-contain"
                />
              </div>
            ) : (
              <img
                src="/cxo_nexus_logo.png"
                alt="CXO Nexus"
                className="h-10 w-auto"
              />
            )}
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent className="flex-1 overflow-y-auto max-h-[calc(100vh-200px)] scrollable-content">
        <SidebarGroup>
          <SidebarGroupLabel className={`font-semibold group-data-[collapsible=icon]:hidden ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Navigation</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {menuItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    onClick={() => handleNavigation(item.url)}
                    isActive={location.pathname === item.url}
                    tooltip={item.title}
                    className={`${isDark ? 'text-gray-300 hover:text-white hover:bg-gray-800 data-[active=true]:bg-gray-800 data-[active=true]:text-white' : 'text-gray-700 hover:text-gray-900 hover:bg-gray-100 data-[active=true]:bg-gray-100 data-[active=true]:text-gray-900'}`}
                  >
                    <item.icon className="w-4 h-4" />
                    <span className="group-data-[collapsible=icon]:hidden">{item.title}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {!isCollapsed && (
          <SidebarGroup>
            <SidebarGroupLabel className={`font-semibold group-data-[collapsible=icon]:hidden ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Chats</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    onClick={handleNewChat}
                    tooltip="New Chat"
                    className={`${isDark ? 'text-gray-300 hover:text-white hover:bg-gray-800' : 'text-gray-700 hover:text-gray-900 hover:bg-gray-100'} transition-colors`}
                  >
                    <Plus className="w-4 h-4" />
                    <span className="group-data-[collapsible=icon]:hidden">New Chat</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
              <ChatHistory
                key={sidebarKey}
                onSelectChat={handleChatSelect}
                activeChatId={activeChatId}
              />
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>

      <SidebarFooter className={`p-4 flex-shrink-0 border-t ${isDark ? 'border-gray-700' : 'border-gray-200'}`}>
        <div className="space-y-3 relative">
          {isCollapsed ? (
            <div
              data-user-trigger
              onClick={handleUserClick}
              className={`flex items-start justify-start cursor-pointer w-6 h-6 rounded-full transition ${isDark ? "hover:bg-gray-800" : "hover:bg-gray-100"}`}
            >
              <UserCircleIcon className={`h-6 w-6 ${isDark ? "text-gray-300" : "text-gray-600"}`} />
              {isUserMenuOpen && (
                <div className={`user-menu-modal absolute left-12 bottom-0 z-30 w-64 p-2 ${isDark ? 'bg-gray-900 text-white border-gray-800' : 'bg-white text-gray-900 border-gray-200'} rounded-xl shadow-lg border flex flex-col gap-1`}
                  style={{ minWidth: 230 }}>
                  <div className="flex items-center gap-2 p-2 max-w-[200px]">
                    <UserCircleIcon className={`h-5 w-5 ${isDark ? "text-gray-400" : "text-gray-600"}`} />
                    <span
                      className={`font-medium text-base truncate cursor-default ${isDark ? "text-white" : "text-gray-900"}`}
                    >{user?.email}</span>
                  </div>
                  <div className={`flex items-center gap-2 p-2 rounded cursor-pointer ${isDark ? "hover:bg-gray-800" : "hover:bg-gray-100"}`}
                    onClick={() => { setIsUserMenuOpen(false); setTimeout(() => navigate('/settings'), 50); }}>
                    <Settings className={`h-4 w-4 ${isDark ? "text-gray-400" : "text-gray-600"}`} />
                    <span className={isDark ? "text-white" : "text-gray-900"}>Settings</span>
                  </div>
                  <div
                    className={`flex items-center gap-2 p-2 rounded cursor-pointer ${isDark ? "hover:bg-gray-800" : "hover:bg-gray-100"}`}
                    onClick={handleLogout}
                  >
                    <LogOut className={`h-4 w-4 ${isDark ? "text-gray-400" : "text-gray-600"}`} />
                    <span className={isDark ? "text-white" : "text-gray-900"}>Log out</span>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              <div
                data-user-trigger
                onClick={handleUserClick}
                className={`flex items-center gap-2 cursor-pointer px-2 py-1 rounded transition ${isDark ? 'hover:bg-gray-800' : 'hover:bg-gray-100'}`}
              >
                <UserCircleIcon className={`h-6 w-6 ${isDark ? 'text-gray-300' : 'text-gray-600'}`} />
                <div className="flex flex-col group-data-[collapsible=icon]:hidden">
                  <span className={`text-sm font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                    {user?.first_name} {user?.last_name}
                  </span>
                  <span className={`text-xs sm:w-24 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                    {user?.email}
                  </span>
                </div>
              </div>
              {isUserMenuOpen && (
                <div
                  className={`user-menu-modal absolute left-0 bottom-16 z-30 w-64 p-2 ${isDark ? 'bg-gray-900 text-white border-gray-800' : 'bg-white text-gray-900 border-gray-200'} rounded-xl shadow-lg border flex flex-col gap-1`}
                  style={{ minWidth: 230 }}
                >
                  <div className="flex items-center gap-2 p-2 max-w-[200px]">
                    <UserCircleIcon className={`h-5 w-5 ${isDark ? "text-gray-400" : "text-gray-600"}`} />
                    <span
                      className={`font-medium text-base truncate ${isDark ? "text-white" : "text-gray-900"}`}
                    >{user?.email}</span>
                  </div>
                  <div
                    className={`flex items-center gap-2 p-2 rounded cursor-pointer ${isDark ? "hover:bg-gray-800" : "hover:bg-gray-100"}`}
                    onClick={() => { setIsUserMenuOpen(false); setTimeout(() => navigate('/settings'), 50); }}
                  >
                    <Settings className={`h-4 w-4 ${isDark ? "text-gray-400" : "text-gray-600"}`} />
                    <span className={isDark ? "text-white" : "text-gray-900"}>Settings</span>
                  </div>
                  <div className={`flex items-center gap-2 p-2 rounded cursor-pointer ${isDark ? "hover:bg-gray-800" : "hover:bg-gray-100"}`}
                    onClick={handleLogout}
                  >
                    <LogOut className={`h-4 w-4 ${isDark ? "text-gray-400" : "text-gray-600"}`} />
                    <span className={isDark ? "text-white" : "text-gray-900"}>Log out</span>
                  </div>
                </div>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={handleLogout}
                className={`w-full ${isDark ? 'border-gray-600 text-gray-300 hover:bg-gray-800 hover:text-white' : 'border-gray-300 text-gray-700 hover:bg-gray-100 hover:text-gray-900'}`}
              >
                <LogOut className="w-4 h-4" />
                <span className="ml-2 group-data-[collapsible=icon]:hidden">Logout</span>
              </Button>
            </>
          )}
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}