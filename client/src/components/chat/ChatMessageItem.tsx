import FormattedMessage from "@/lib/chatFormatter";
import { cn } from "@/lib/utils";
import { Bot, User } from "lucide-react";
import React from "react";

interface ChatMessageItemProps {
    id: string;
    type: "user" | "assistant";
    content: string;
    timestamp: Date;
    isDark: boolean;
    extraContent?: React.ReactNode;
    inlineActions?: React.ReactNode;
    isLatest?: boolean;
}

const ChatMessageItem: React.FC<ChatMessageItemProps> = ({
    id,
    type,
    content,
    timestamp,
    isDark,
    extraContent,
    inlineActions,
}) => {
    const isUser = type === "user";

    return (
        <div
            key={id}
            className={cn(
                "flex w-full gap-3 animate-fade-in group px-4",
                isUser ? "justify-end" : "justify-start"
            )}
        >
            {!isUser && (
                <div className="flex-shrink-0 w-10 h-10 rounded-xl relative overflow-hidden shadow-xl flex items-center justify-center mt-1 ring-1 ring-blue-500/20">
                    <div
                        className={cn(
                            "absolute inset-0 bg-gradient-to-t bg-[length:200%_200%] animate-gradient-move",
                            isDark
                                ? "from-[#00437A] via-[#1E5C99] to-[#FD8100]"
                                : "from-[#00437A] via-[#3C7CC0] to-[#FD8100]"
                        )}
                    ></div>
                    <Bot size={20} className="text-white relative z-10" />
                </div>
            )}

            <div
                className={cn(
                    "flex flex-col max-w-[88%] sm:max-w-[80%]",
                    isUser ? "items-end" : "items-start"
                )}
            >
                {!isUser && extraContent && <div className="w-full">{extraContent}</div>}
                <div
                    className={cn(
                        "relative rounded-2xl px-6 py-2 shadow-xl border transition-all duration-300 w-full cursor-default",
                        isUser
                            ? isDark
                                ? "bg-gray-800 border-gray-700 text-white shadow-black/20"
                                : "bg-white border-gray-200 text-gray-800 shadow-gray-200/50"
                            : isDark
                                ? "bg-gray-900/40 border-blue-500/10 text-gray-200 shadow-black/40"
                                : "bg-white border-blue-100/50 text-gray-800 shadow-blue-50/50",
                        "hover:scale-[1.005]"
                    )}
                >
                    {isUser ? (
                        <p className="text-sm sm:text-base leading-relaxed whitespace-pre-wrap">{content}</p>
                    ) : (
                        <div className="flex items-start justify-between gap-2">
                            <div className="flex-1">
                                <FormattedMessage content={content} isDark={isDark} />
                            </div>
                            {inlineActions && (
                                <div className="flex-shrink-0 mt-0.5">
                                    {inlineActions}
                                </div>
                            )}
                        </div>
                    )}

                    <div
                        className={cn(
                            "absolute bottom-[-20px] opacity-0 group-hover:opacity-100 transition-opacity duration-300",
                            isUser ? "right-2" : "left-2"
                        )}
                    >
                        <span
                            className={cn(
                                "text-[10px] font-medium tracking-wider uppercase",
                                isDark ? "text-gray-600" : "text-gray-400"
                            )}
                        >
                            {timestamp.toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                            })}
                        </span>
                    </div>
                </div>
                {isUser && extraContent && <div className="w-full mt-2">{extraContent}</div>}
            </div>

            {isUser && (
                <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center shadow-xl mt-1 ring-1 ring-orange-500/20">
                    <User size={20} className="text-white" />
                </div>
            )}
        </div>
    );
};

export default ChatMessageItem;