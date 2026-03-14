import { Bot } from "lucide-react";
import React from "react";

interface ThinkingMessageProps {
    isDark: boolean;
}

const ThinkingMessage: React.FC<ThinkingMessageProps> = ({ isDark }) => {
    return (
        <div className="flex gap-4 mb-8 justify-start items-start animate-fade-in px-4">
            <div className="flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center shadow-lg relative overflow-hidden ring-1 ring-blue-500/20">
                <div
                    className={`absolute inset-0 bg-gradient-to-t ${isDark
                        ? 'from-[#00437A] via-[#1E5C99] to-[#FD8100]'
                        : 'from-[#00437A] via-[#3C7CC0] to-[#FD8100]'
                        } bg-[length:200%_200%] animate-gradient-move`}
                ></div>
                <Bot size={20} className="text-white relative z-10" />
            </div>
            <div className="max-w-4xl">
                <div className={`backdrop-blur-md shadow-xl rounded-2xl px-5 py-3 border ${isDark
                    ? 'bg-gray-900/50 border-blue-500/10'
                    : 'bg-white border-blue-100/50'
                    }`}>
                    <div className="flex items-center space-x-2">
                        <div className="w-2 h-2 rounded-full bg-blue-500/60 animate-bounce" style={{ animationDelay: '0s' }}></div>
                        <div className="w-2 h-2 rounded-full bg-blue-500/60 animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                        <div className="w-2 h-2 rounded-full bg-blue-500/60 animate-bounce" style={{ animationDelay: '0.4s' }}></div>
                    </div>
                </div>
            </div>
            <style>{`
        @keyframes gradient-move {
          0% { background-position: 50% 100%; }
          50% { background-position: 50% 0%; }
          100% { background-position: 50% 100%; }
        }
        .animate-gradient-move {
          background-size: 200% 200%;
          animation: gradient-move 5s ease infinite;
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fade-in {
          animation: fadeIn 0.3s ease-out forwards;
        }
      `}</style>
        </div>
    );
};

export default ThinkingMessage;