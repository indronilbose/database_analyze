import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useTheme } from "@/components/ui/themeProvider";
import { axiosInstance, useAuth } from "@/contexts/AuthContext";
import { useDatabaseSelection } from "@/contexts/DatabaseSelectionContext";
import { questionToCategory } from "@/lib/questionsData";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, Lightbulb, RefreshCcw, Search } from "lucide-react";
import React, { useEffect, useState } from "react";

interface SuggestedQuestionsSidebarProps {
    onQuestionClick: (question: string) => void;
    isDashboard?: boolean;
    isLoading?: boolean;
    className?: string;
}

interface Question {
    question: string;
}

interface DatabaseInfo {
    pk_id: number;
    db_type: string;
    database_name: string;
    talksight: {
        predefined_questions: Question[];
        suggested_questions: Question[];
    };
    dashboard: {
        predefined_questions: Question[];
        suggested_questions: Question[];
    };
}

interface SuggestedQuestionsResponse {
    status: boolean;
    user_id: string;
    pk_id?: number;
    pk_ids?: number[];
    databases: DatabaseInfo[];
}

const categoryColors: Record<string, string> = {
    Dashboards:
        "bg-blue-500/15 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400 border-blue-500/30",
    Claims:
        "bg-amber-500/15 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400 border-amber-500/30",
    Policies:
        "bg-emerald-500/15 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400 border-emerald-500/30",
    Financials:
        "bg-purple-500/15 text-purple-600 dark:bg-purple-500/20 dark:text-purple-400 border-purple-500/30",
    "AI Suggested":
        "bg-indigo-500/15 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-400 border-indigo-500/30",
    Predefined:
        "bg-teal-500/15 text-teal-600 dark:bg-teal-500/20 dark:text-teal-400 border-teal-500/30",
};

function getCategoryBadgeClass(category: string) {
    return categoryColors[category] ?? "bg-muted text-muted-foreground border-border";
}

interface QuestionListProps {
    groups: Record<string, string[]>;
    order: string[];
    activeCategory: string;
    setActiveCategory: (c: string) => void;
    onQuestionClick: (q: string) => void;
    isDark: boolean;
    isLoading?: boolean;
}

const QuestionList: React.FC<QuestionListProps> = ({
    groups,
    order,
    activeCategory,
    setActiveCategory,
    onQuestionClick,
    isDark,
    isLoading,
}) => {
    const questions = groups[activeCategory] || [];

    if (order.length === 0) {
        return (
            <div className="flex-1 flex items-center justify-center p-4 text-center text-sm text-gray-500 dark:text-gray-400">
                No questions available. Try generating some.
            </div>
        );
    }

    return (
        <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
            <div className="flex flex-wrap gap-1.5 px-4 py-3 shrink-0">
                {order.map((cat) => (
                    <button
                        key={cat}
                        onClick={() => !isLoading && setActiveCategory(cat)}
                        className={`focus:outline-none ${isLoading ? "cursor-not-allowed" : ""}`}
                        disabled={isLoading}
                    >
                        <Badge
                            variant="outline"
                            className={`text-[11px] px-2.5 py-1 transition-all duration-200 ${isLoading ? "opacity-50" : "cursor-pointer"} ${activeCategory === cat
                                ? getCategoryBadgeClass(cat) + " ring-1 ring-offset-1 ring-offset-background " +
                                (isDark ? "ring-white/20" : "ring-black/10")
                                : isDark
                                    ? "text-gray-400 border-gray-700 hover:border-gray-500 hover:text-gray-300"
                                    : "text-gray-500 border-gray-300 hover:border-gray-400 hover:text-gray-700"
                                }`}
                        >
                            {cat}
                            <span
                                className={`ml-1.5 text-[10px] ${activeCategory === cat ? "opacity-80" : "opacity-50"
                                    }`}
                            >
                                {groups[cat].length}
                            </span>
                        </Badge>
                    </button>
                ))}
            </div>

            <Separator />

            <ScrollArea className="flex-1 min-h-0" style={{ overscrollBehavior: 'contain' }}>
                <div className="px-3 py-3 space-y-1.5">
                    {questions.map((q, idx) => (
                        <button
                            key={idx}
                            onClick={() => !isLoading && onQuestionClick(q)}
                            className={`group flex items-start gap-2.5 w-full text-left px-3 py-2.5 rounded-lg transition-all duration-200 ${isLoading
                                ? "cursor-not-allowed opacity-60"
                                : isDark
                                    ? "hover:bg-gray-800/70 active:bg-gray-700/70"
                                    : "hover:bg-gray-100 active:bg-gray-200/80"
                                }`}
                            disabled={isLoading}
                        >
                            <Search
                                size={14}
                                className={`flex-shrink-0 mt-0.5 transition-colors duration-200 ${isDark
                                    ? "text-blue-400"
                                    : "text-blue-500"
                                    } ${!isLoading && (isDark ? "group-hover:text-blue-300" : "group-hover:text-blue-600")}`}
                            />
                            <span
                                className={`text-[13px] leading-relaxed transition-colors duration-200 ${isDark
                                    ? "text-gray-300"
                                    : "text-gray-600"
                                    } ${!isLoading && (isDark ? "group-hover:text-gray-100" : "group-hover:text-gray-900")}`}
                            >
                                {q}
                            </span>
                        </button>
                    ))}
                </div>
            </ScrollArea>
        </div>
    );
};

const SuggestedQuestionsSidebar: React.FC<SuggestedQuestionsSidebarProps> = ({
    onQuestionClick,
    isDashboard = false,
    isLoading = false,
    className,
}) => {
    const { theme } = useTheme();
    const isDark =
        theme === "dark" ||
        (theme === "system" &&
            window.matchMedia("(prefers-color-scheme: dark)").matches);

    const { user } = useAuth();
    const { selectedDatabases } = useDatabaseSelection();
    const currentDbId = selectedDatabases[0]?.pk_id;

    const [localData, setLocalData] = useState<SuggestedQuestionsResponse | null>(null);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [activeCategory, setActiveCategory] = useState("");
    const [isExpanded, setIsExpanded] = useState(false);
    const [isMobile, setIsMobile] = useState(false);
    const [mobileOpen, setMobileOpen] = useState(false);

    // Fetch suggested questions using essentially the same logic as the modal
    const { data: queryData, isLoading: isQueryLoading } = useQuery<SuggestedQuestionsResponse>({
        queryKey: ["sidebar-suggested-questions", currentDbId, isDashboard],
        queryFn: async () => {
            if (!user?.id || !currentDbId) return null;
            const response = await axiosInstance.post(`${import.meta.env.VITE_API_AUTH_URL}/talk/suggested-questions`, {
                user_id: user.id,
                pk_id: currentDbId,
            });
            return response.data;
        },
        enabled: !!user?.id && !!currentDbId,
        staleTime: Infinity,
        refetchOnWindowFocus: false,
    });

    useEffect(() => {
        if (queryData) {
            setLocalData(queryData);
        }
    }, [queryData, currentDbId]);

    const handleRefresh = async (e?: React.MouseEvent) => {
        if (e) e.stopPropagation();
        if (!user?.id || !currentDbId || isRefreshing) return;

        setIsRefreshing(true);
        try {
            const response = await axiosInstance.post(`${import.meta.env.VITE_API_AUTH_URL}/talk/regenerate-suggested-questions`, {
                user_id: user.id,
                pk_id: currentDbId,
            });

            if (response.data?.status) {
                setLocalData(response.data);
            }
        } catch (error) {
            console.error("Error refreshing suggested questions:", error);
        } finally {
            setIsRefreshing(false);
        }
    };

    // Parse the data for grouping
    const chatTypeKey = isDashboard ? "dashboard" : "talksight";
    const dbInfo = localData?.databases?.find(db => db.pk_id === currentDbId);

    const predefinedQs = dbInfo?.[chatTypeKey]?.predefined_questions?.map(q => typeof q.question === 'object' ? (q.question as any).question : q.question) || [];
    const suggestedQs = dbInfo?.[chatTypeKey]?.suggested_questions?.map(q => typeof q.question === 'object' ? (q.question as any).question : q.question) || [];

    const { groups, order } = React.useMemo(() => {
        const newGroups: Record<string, string[]> = {};
        const newOrder: string[] = [];

        predefinedQs.forEach((q) => {
            const category = questionToCategory[q] || "Predefined";
            if (!newGroups[category]) {
                newGroups[category] = [];
                newOrder.push(category);
            }
            if (!newGroups[category].includes(q)) {
                newGroups[category].push(q);
            }
        });

        if (suggestedQs.length > 0) {
            newGroups["AI Suggested"] = suggestedQs;
            newOrder.push("AI Suggested");
        }

        return { groups: newGroups, order: newOrder };
    }, [predefinedQs, suggestedQs]);

    // Update active category when data changes
    useEffect(() => {
        if (order.length > 0 && !order.includes(activeCategory)) {
            setActiveCategory(order[0]);
        }
    }, [order]);

    useEffect(() => {
        const mql = window.matchMedia("(max-width: 1023px)");
        const handler = (e: MediaQueryListEvent | MediaQueryList) =>
            setIsMobile(e.matches);
        handler(mql);
        mql.addEventListener("change", handler);
        return () => mql.removeEventListener("change", handler);
    }, []);

    const isSidebarLoading = isQueryLoading || isRefreshing;
    const isGeneralLoading = isLoading || isSidebarLoading;

    if (isMobile) {
        return (
            <>
                <Button
                    size="icon"
                    variant="outline"
                    onClick={() => setMobileOpen(true)}
                    className={cn(
                        `fixed bottom-24 right-4 z-40 h-11 w-11 rounded-full shadow-lg border backdrop-blur-sm transition-all duration-200`,
                        isDark ? "bg-gray-800/90 border-gray-700 hover:bg-gray-700 text-yellow-400" : "bg-white/90 border-gray-200 hover:bg-gray-50 text-yellow-500",
                        className
                    )}
                    title="Suggested Questions"
                >
                    <Lightbulb size={20} />
                </Button>

                <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                    <SheetContent
                        side="right"
                        className={cn("w-[85vw] max-w-sm p-0 flex flex-col overflow-hidden", isDark ? "bg-gray-900 border-gray-800" : "bg-white border-gray-200")}
                    >
                        <SheetHeader className="px-4 pt-4 pb-2 shrink-0">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-yellow-400 to-amber-500 flex items-center justify-center">
                                        <Lightbulb size={16} className="text-white" />
                                    </div>
                                    <div className="text-left">
                                        <SheetTitle className="text-base leading-tight">
                                            Suggested Questions
                                        </SheetTitle>
                                        <SheetDescription className="text-xs">
                                            Click to ask a question
                                        </SheetDescription>
                                    </div>
                                </div>
                                <button
                                    onClick={handleRefresh}
                                    disabled={isGeneralLoading}
                                    className={cn(
                                        "ml-auto group flex items-center gap-2 px-2 py-1 rounded-full transition-all duration-500 border shadow-sm relative overflow-hidden",
                                        isDark
                                            ? "bg-gray-800/80 border-gray-700/50 text-gray-400 hover:text-blue-400 hover:border-blue-500/50 hover:bg-gray-800"
                                            : "bg-gray-50/80 border-gray-200/80 text-gray-500 hover:text-blue-600 hover:border-blue-200 hover:bg-white",
                                        isGeneralLoading && "cursor-not-allowed opacity-70"
                                    )}
                                    title="Refresh Questions"
                                >
                                    <div className={cn(
                                        "absolute inset-0 bg-gradient-to-r from-blue-500/10 to-indigo-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-500"
                                    )} />
                                    <RefreshCcw
                                        size={12}
                                        className={cn(
                                            "relative z-10 transition-transform duration-700",
                                            isRefreshing ? "animate-spin" : "group-hover:rotate-180"
                                        )}
                                    />
                                    <span className="relative z-10 text-[9px] font-bold uppercase tracking-wider">
                                        {isRefreshing ? "Regen..." : "Refresh"}
                                    </span>
                                </button>
                            </div>
                        </SheetHeader>

                        <Separator />

                        <div className="flex-1 flex flex-col overflow-hidden relative">
                            {isSidebarLoading ? (
                                <div className="flex-1 flex flex-col items-center justify-center gap-4">
                                    <div className="relative">
                                        <div className="w-10 h-10 border-4 border-blue-500/20 border-t-blue-500 rounded-full animate-spin"></div>
                                        <div className="absolute inset-0 w-10 h-10 border-4 border-transparent border-b-indigo-500 rounded-full animate-spin [animation-duration:1.5s]"></div>
                                    </div>
                                    <p className={cn("text-[10px] font-medium animate-pulse", isDark ? "text-gray-400" : "text-gray-500")}>
                                        {isRefreshing ? "Curating fresh insights..." : "Loading questions..."}
                                    </p>
                                </div>
                            ) : (
                                <QuestionList
                                    groups={groups}
                                    order={order}
                                    activeCategory={activeCategory}
                                    setActiveCategory={setActiveCategory}
                                    onQuestionClick={(q) => {
                                        onQuestionClick(q);
                                        setMobileOpen(false);
                                    }}
                                    isDark={isDark}
                                    isLoading={isLoading}
                                />
                            )}
                        </div>
                    </SheetContent>
                </Sheet>
            </>
        );
    }

    return (
        <div
            className={cn(
                `hidden lg:flex flex-col flex-shrink-0 border-l overflow-hidden h-[calc(100vh-4rem)] sticky top-16 self-start z-10 transition-all duration-300 ease-in-out`,
                isExpanded ? "w-[300px]" : "w-12",
                isDark ? "border-gray-800 bg-gray-950/80" : "border-gray-200 bg-gray-50/80",
                className
            )}
        >
            {isExpanded ? (
                <>
                    <div className={cn("flex items-center justify-between px-4 py-3 border-b shrink-0", isDark ? "border-gray-800" : "border-gray-200")}>
                        <div className="flex items-center gap-2.5">
                            <div className="h-7 w-7 rounded-lg bg-gradient-to-br from-yellow-400 to-amber-500 flex items-center justify-center shadow-sm">
                                <Lightbulb size={14} className="text-white" />
                            </div>
                            <span
                                className={cn("text-sm font-semibold whitespace-nowrap", isDark ? "text-white" : "text-gray-900")}
                            >
                                Suggestions
                            </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                            <button
                                onClick={handleRefresh}
                                disabled={isGeneralLoading}
                                className={cn(
                                    "group flex items-center gap-2 px-2 py-1 rounded-full transition-all duration-500 border shadow-sm relative overflow-hidden",
                                    isDark
                                        ? "bg-gray-800/80 border-gray-700/50 text-gray-400 hover:text-blue-400 hover:border-blue-500/50 hover:bg-gray-800"
                                        : "bg-gray-50/80 border-gray-200/80 text-gray-500 hover:text-blue-600 hover:border-blue-200 hover:bg-white",
                                    isGeneralLoading && "cursor-not-allowed opacity-70"
                                )}
                                title="Refresh Questions"
                            >
                                <div className={cn(
                                    "absolute inset-0 bg-gradient-to-r from-blue-500/10 to-indigo-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-500"
                                )} />
                                <RefreshCcw
                                    size={12}
                                    className={cn(
                                        "relative z-10 transition-transform duration-700",
                                        isRefreshing ? "animate-spin" : "group-hover:rotate-180"
                                    )}
                                />
                                <span className="relative z-10 text-[9px] font-bold uppercase tracking-wider">
                                    {isRefreshing ? "Regen..." : "Refresh"}
                                </span>
                            </button>
                            <button
                                onClick={() => setIsExpanded(false)}
                                className={cn("p-1.5 rounded-lg transition-colors flex-shrink-0", isDark ? "hover:bg-gray-800 text-gray-400" : "hover:bg-gray-200 text-gray-500")}
                                title="Collapse panel"
                            >
                                <ChevronLeft size={16} />
                            </button>
                        </div>
                    </div>

                    <div className="flex flex-col flex-1 min-h-0 relative">
                        {isSidebarLoading ? (
                            <div className="flex-1 flex flex-col items-center justify-center gap-4">
                                <div className="relative">
                                    <div className="w-10 h-10 border-4 border-blue-500/20 border-t-blue-500 rounded-full animate-spin"></div>
                                    <div className="absolute inset-0 w-10 h-10 border-4 border-transparent border-b-indigo-500 rounded-full animate-spin [animation-duration:1.5s]"></div>
                                </div>
                                <p className={cn("text-[10px] font-medium animate-pulse", isDark ? "text-gray-400" : "text-gray-500")}>
                                    {isRefreshing ? "Curating insights..." : "Loading..."}
                                </p>
                            </div>
                        ) : (
                            <QuestionList
                                groups={groups}
                                order={order}
                                activeCategory={activeCategory}
                                setActiveCategory={setActiveCategory}
                                onQuestionClick={onQuestionClick}
                                isDark={isDark}
                                isLoading={isLoading}
                            />
                        )}
                    </div>
                </>
            ) : (
                <button
                    onClick={() => setIsExpanded(true)}
                    className={cn(
                        "flex flex-col items-center py-4 w-full h-full transition-all duration-200",
                        isDark ? "hover:bg-gray-800/50 text-gray-400" : "hover:bg-gray-200/50 text-gray-500"
                    )}
                    title="Expand Suggestions"
                >
                    <div className={cn("p-2 rounded-lg mb-4 transition-transform hover:scale-110", isDark ? "bg-gray-800" : "bg-gray-200")}>
                        <Lightbulb size={18} className={isDark ? "text-yellow-400" : "text-yellow-500"} />
                    </div>
                    <span
                        className={cn("text-[10px] font-bold tracking-widest whitespace-nowrap", isDark ? "text-gray-500" : "text-gray-400")}
                        style={{ writingMode: "vertical-rl", textOrientation: "mixed" }}
                    >
                        SUGGESTIONS
                    </span>
                </button>
            )}
            <style>{`
                @keyframes bounceDot {
                    0%, 80%, 100% { transform: translateY(0); }
                    40% { transform: translateY(-6px); }
                }
                .animate-bounce-dot {
                    animation: bounceDot 1s infinite ease-in-out;
                }
            `}</style>
        </div>
    );
};

export default SuggestedQuestionsSidebar;