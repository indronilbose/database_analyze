import Logo from "@/components/Logo";
import { cn } from "@/lib/utils";
import React from "react";

interface ChatContainerProps {
    children: React.ReactNode;
    hasSubmitted: boolean;
    isDark: boolean;
    title: string;
    description: string;
    messagesEndRef: React.RefObject<HTMLDivElement>;
    initialContent?: React.ReactNode;
}

const ChatContainer: React.FC<ChatContainerProps> = ({
    children,
    hasSubmitted,
    isDark,
    title,
    description,
    messagesEndRef,
    initialContent,
}) => {
    const internalEndRef = React.useRef<HTMLDivElement>(null);
    const prevChildCountRef = React.useRef(0);
    const childCount = React.Children.count(children);

    React.useEffect(() => {
        if (!hasSubmitted) return;
        if (childCount > prevChildCountRef.current) {
            const scrollTop = window.scrollY;
            const scrollHeight = document.documentElement.scrollHeight;
            const clientHeight = window.innerHeight;
            const isNearBottom = Math.ceil(scrollTop + clientHeight) >= scrollHeight - 150;
            if (isNearBottom && prevChildCountRef.current > 0) {
                requestAnimationFrame(() => {
                    internalEndRef.current?.scrollIntoView({ behavior: "smooth" });
                });
            }
        }
        prevChildCountRef.current = childCount;
    }, [childCount, hasSubmitted]);

    return (
        <div
            className={cn(
                "w-full",
                hasSubmitted ? "" : "flex-1 flex flex-col"
            )}
        >
            {!hasSubmitted ? (
                <div className="flex-1 flex flex-col items-center justify-between text-center px-4 sm:px-6 py-2 animate-fade-in relative">
                    <div className="space-y-4">
                        <div className="relative">
                            <Logo />
                        </div>
                        <h1
                            className={cn(
                                "text-4xl font-bold pb-2 px-1 bg-gradient-to-r bg-clip-text text-transparent",
                                isDark ? "from-blue-400 to-orange-400" : "from-blue-600 to-orange-600"
                            )}
                        >
                            {title}
                        </h1>
                        <p className={cn("max-w-md text-sm", isDark ? "text-gray-400" : "text-gray-600")}>
                            {description}
                        </p>
                    </div>
                    <div className="w-full">
                        {initialContent}
                    </div>
                </div>
            ) : (
                <div className="max-w-4xl mx-auto space-y-2 py-2 pb-28 w-full">
                    {children}
                    <div ref={internalEndRef} />
                </div>
            )}
        </div>
    );
};

export default ChatContainer;