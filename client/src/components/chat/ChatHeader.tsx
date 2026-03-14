
import React from 'react';
import { Bot } from "lucide-react";
import { useTheme } from "@/components/ui/themeProvider";

const ChatHeader = () => {
  const { theme } = useTheme();
  const isDark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  
  return (
    <div className={`${isDark ? 'bg-gray-800 border-gray-700' : 'bg-blue-600'} text-white p-4 rounded-t-lg flex items-center gap-2 border`}>
      <Bot className="w-5 h-5" />
      <h3 className="font-semibold">AI Assistant</h3>
      <div className="ml-auto w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
    </div>
  );
};

export default ChatHeader;
