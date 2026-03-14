import { cn } from "@/lib/utils";
import { ArrowUp, Lightbulb, Loader2, Mic, Plus, X } from "lucide-react";
import React, { useEffect, useRef } from "react";
import AudioWaveformAnimation from "./AudioWaveformAnimation";

interface ChatInputProps {
    value: string;
    onChange: (value: string) => void;
    onSubmit: (question?: string) => void;
    onMicClick?: () => void;
    onBulbClick?: () => void;
    onPlusClick?: () => void;
    isLoading?: boolean;
    isListening?: boolean;
    isBulbActive?: boolean;
    placeholder?: string;
    isDark: boolean;
    showPlus?: boolean;
    showBulb?: boolean;
    showMic?: boolean;
    className?: string;
    showDatabasePopup?: boolean;
    renderDatabasePopup?: () => React.ReactNode;
    variant?: "centered" | "bottom";
}

const ChatInput: React.FC<ChatInputProps> = ({
    value,
    onChange,
    onSubmit,
    onMicClick,
    onBulbClick,
    onPlusClick,
    isLoading = false,
    isListening = false,
    isBulbActive = false,
    placeholder = "Ask anything...",
    isDark,
    showPlus = true,
    showBulb = true,
    showMic = true,
    className,
    showDatabasePopup = false,
    renderDatabasePopup,
    variant = "bottom",
}) => {
    const inputRef = useRef<HTMLInputElement>(null);

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "Enter" && !isLoading) {
            e.preventDefault();
            onSubmit();
        }
    };

    useEffect(() => {
        if (variant === "centered" && inputRef.current) {
            inputRef.current.focus();
        }
    }, [variant]);

    const isSendDisabled = !value.trim() || isLoading;

    return (
        <div
            className={cn(
                "w-full transition-all duration-300",
                variant === "centered" ? "max-w-2xl sm:max-w-3xl" : "w-full",
                className
            )}
        >
            <div
                className={cn(
                    "relative backdrop-blur-xl border rounded-lg shadow-lg p-2 transition-all duration-300",
                    isDark
                        ? "bg-gray-800/60 border-gray-600/40 hover:shadow-gray-900/40"
                        : "bg-gray-100/80 border-gray-300/50 hover:shadow-gray-200/40",
                    variant === "bottom" && (isDark ? "bg-gray-800/70 shadow-md" : "bg-gray-100/90 shadow-md"),
                    "hover:shadow-xl"
                )}
            >
                <div className="flex items-center gap-2 sm:gap-3">
                    {showPlus && (
                        <div className="relative">
                            <button
                                onClick={onPlusClick}
                                className={cn(
                                    "p-1.5 sm:p-2 rounded-lg transition-all duration-200 flex-shrink-0 group",
                                    isDark
                                        ? "bg-gray-700/80 text-gray-300 hover:bg-gray-600/80"
                                        : "bg-gray-200/80 text-gray-600 hover:bg-gray-300/80",
                                    isLoading && "opacity-50 cursor-not-allowed"
                                )}
                                title="Add attachment"
                                disabled={isLoading}
                            >
                                <Plus
                                    size={variant === "centered" ? 16 : 18}
                                    className="group-hover:scale-110 transition-transform"
                                />
                            </button>
                            {showDatabasePopup && renderDatabasePopup && renderDatabasePopup()}
                        </div>
                    )}

                    <div className="flex-1 relative flex items-center min-w-0 h-9 sm:h-10">
                        {isListening ? (
                            <div className="absolute inset-0 flex items-center z-10 animate-in fade-in duration-300">
                                <div className={cn(
                                    "flex items-center gap-4 px-4 w-full h-full rounded-lg backdrop-blur-sm",
                                    isDark ? "bg-gray-900/40" : "bg-white/40"
                                )}>
                                    <div className="flex-1 overflow-hidden">
                                        <AudioWaveformAnimation isDark={isDark} className="justify-start mask-fade-out" />
                                    </div>
                                    <span className={cn(
                                        "text-[10px] sm:text-xs font-bold tracking-widest uppercase animate-pulse shrink-0 opacity-80",
                                        isDark ? "text-blue-400" : "text-blue-600"
                                    )}>
                                        Listening
                                    </span>
                                </div>
                            </div>
                        ) : null}

                        <input
                            ref={inputRef}
                            className={cn(
                                "w-full bg-transparent border-none outline-none text-sm font-medium transition-opacity duration-300",
                                isDark
                                    ? "placeholder-gray-400 text-white"
                                    : "placeholder-gray-500 text-gray-900",
                                isLoading && "cursor-not-allowed opacity-70",
                                isListening && "opacity-0 pointer-events-none"
                            )}
                            type="text"
                            placeholder={placeholder}
                            value={value}
                            onChange={(e) => onChange(e.target.value)}
                            onKeyDown={handleKeyDown}
                            disabled={isLoading}
                        />
                    </div>

                    <div className="flex items-center gap-1 sm:gap-1.5 flex-shrink-0">

                        {/* {showBulb && (
                            <button
                                onClick={onBulbClick}
                                className={cn(
                                    "p-1.5 sm:p-2 rounded-lg transition-all duration-200 group",
                                    isDark ? "text-gray-400 hover:text-yellow-500" : "text-gray-500 hover:text-yellow-600",
                                    isLoading && "cursor-not-allowed opacity-50"
                                )}
                                title="Suggested Questions"
                                disabled={isLoading}
                            >
                                <Lightbulb
                                    size={variant === "centered" ? 18 : 16}
                                    className={cn(
                                        "transition-transform group-hover:scale-110",
                                        isBulbActive && "animate-pulse"
                                    )}
                                />
                            </button>
                        )} */}

                        {showMic && (
                            <button
                                onClick={onMicClick}
                                className={cn(
                                    "p-1.5 sm:p-2 rounded-lg transition-all duration-200 group shadow-sm",
                                    isListening
                                        ? "bg-red-500 text-white hover:bg-red-600 shadow-red-500/20"
                                        : isDark
                                            ? "bg-gray-700 text-gray-300 hover:bg-gray-600"
                                            : "bg-gray-100 text-gray-600 hover:bg-gray-200",
                                    isLoading && "cursor-not-allowed opacity-50"
                                )}
                                title={isListening ? "Stop listening" : "Start voice input"}
                                disabled={isLoading}
                            >
                                {isListening ? (
                                    <X
                                        size={variant === "centered" ? 18 : 16}
                                        className="group-hover:scale-110 transition-transform"
                                    />
                                ) : (
                                    <Mic
                                        size={variant === "centered" ? 18 : 16}
                                        className="group-hover:scale-110 transition-transform"
                                    />
                                )}
                            </button>
                        )}

                        <button
                            onClick={() => onSubmit()}
                            className={cn(
                                "p-1.5 sm:p-2.5 rounded-lg transition-all duration-200 group relative overflow-hidden flex items-center justify-center min-w-[32px] sm:min-w-[40px] h-8 sm:h-10",
                                !isSendDisabled
                                    ? "text-white shadow-lg shadow-blue-500/20"
                                    : isDark
                                        ? "bg-gray-700 text-gray-500 cursor-not-allowed"
                                        : "bg-gray-100 text-gray-400 cursor-not-allowed"
                            )}
                            disabled={isSendDisabled}
                            title="Send message"
                        >
                            {!isSendDisabled && (
                                <div
                                    className={cn(
                                        "absolute inset-0 bg-gradient-to-t bg-[length:200%_200%] animate-gradient",
                                        isDark
                                            ? "from-[#00437A] via-[#1E5C99] to-[#FD8100]"
                                            : "from-[#00437A] via-[#3C7CC0] to-[#FD8100]"
                                    )}
                                    style={{ zIndex: 0 }}
                                ></div>
                            )}
                            {isLoading ? (
                                <Loader2 size={variant === "centered" ? 18 : 16} className="relative z-10 animate-spin" />
                            ) : (
                                <ArrowUp
                                    size={variant === "centered" ? 16 : 14}
                                    className="relative z-10 group-hover:scale-110 transition-transform"
                                />
                            )}
                        </button>
                    </div>
                </div>
            </div>
            <style>{`
        @keyframes gradient {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
        .animate-gradient {
          animation: gradient 3s ease infinite;
        }
        .mask-fade-out {
          mask-image: linear-gradient(to right, transparent, black 15%, black 85%, transparent);
        }
      `}</style>
        </div>
    );
};

export default ChatInput;