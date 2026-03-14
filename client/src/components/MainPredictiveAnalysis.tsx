import { useTheme } from "@/components/ui/themeProvider";
import { useToast } from "@/components/ui/use-toast";
import { axiosInstance, useAuth } from "@/contexts/AuthContext";
import { useDatabaseSelection } from "@/contexts/DatabaseSelectionContext";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from 'react-router-dom';
import { v4 as uuidv4 } from "uuid";
import ChatContainer from "./chat/ChatContainer";
import ChatMessageItem from "./chat/ChatMessageItem";
import ThinkingMessage from "./chat/ThinkingMessage";
import DatabaseSelector from "./database/DatabaseSelector";
import DatabaseSelectionModal from "./modals/DatabaseSelectionModal";
import ChatInput from "./ui/ChatInput";

interface APIResponse {
    details: any;
    response_text?: string;
    audio_url?: string;
    data?: any;
    summary?: string;
    chat_id?: string;
    pk_id?: number;
    question?: string;
    status?: boolean;
    error?: string;
}

interface ChatMessage {
    id: string;
    type: "user" | "assistant";
    content: string;
    timestamp: Date;
    data?: APIResponse;
}

const MainPredictiveAnalysis = () => {
    const { user } = useAuth();
    const { toast } = useToast();
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const { theme } = useTheme();
    const [loadHistory, setLoadHistory] = useState(false);
    const [input, setInput] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [listening, setListening] = useState(false);
    const urlChatId = searchParams.get('chatId');
    const [hasSubmitted, setHasSubmitted] = useState(!!urlChatId);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const { selectedDatabases, fetchAllDatabases } = useDatabaseSelection();
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const recognitionRef = useRef<any>(null);
    const [chatId, setChatId] = useState<string | null>(null);
    const queryClient = useQueryClient();
    const [showDatabaseModal, setShowDatabaseModal] = useState(false);
    const [showDatabasePopup, setShowDatabasePopup] = useState(false);

    const isDark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);

    useEffect(() => {
        if ('webkitSpeechRecognition' in window) {
            recognitionRef.current = new (window as any).webkitSpeechRecognition();
            recognitionRef.current.continuous = false;
            recognitionRef.current.interimResults = false;
            recognitionRef.current.lang = 'en-US';
            recognitionRef.current.onresult = (event: any) => {
                const transcript = event.results[0][0].transcript;
                setInput(transcript);
                setListening(false);
            };
            recognitionRef.current.onerror = () => setListening(false);
        }
    }, []);

    useEffect(() => {
        if (urlChatId) {
            setChatId(urlChatId);
            if (urlChatId !== chatId) setLoadHistory(true);
        } else {
            setChatId(null);
            setMessages([]);
            setHasSubmitted(false);
        }
    }, [urlChatId, chatId]);

    useEffect(() => {
        if (chatId && loadHistory) {
            fetchChatHistory();
            setLoadHistory(false);
        }
    }, [chatId, loadHistory]);

    const fetchChatHistory = async () => {
        if (!chatId || !user?.id) return;
        setIsLoading(true);
        try {
            const { data } = await axiosInstance.post(`${import.meta.env.VITE_API_AUTH_URL}/chatHistory`, {
                user_id: user.id,
                chat_id: chatId,
            });

            if (data?.status && Array.isArray(data.chat_history)) {
                const history: ChatMessage[] = [];
                data.chat_history.forEach((item: any) => {
                    history.push({
                        id: uuidv4(),
                        type: "user",
                        content: item.question,
                        timestamp: new Date(item.timestamp),
                    });
                    history.push({
                        id: uuidv4(),
                        type: "assistant",
                        content: item.answer?.error || item.answer?.response_text || item.answer?.summary || "Analysis completed.",
                        timestamp: new Date(item.timestamp),
                        data: item.answer,
                    });
                });
                setMessages(history);
                setHasSubmitted(true);
            }
        } catch (error) {
            console.error("History fetch error:", error);
        } finally {
            setIsLoading(false);
        }
    };

    const handlePlusClick = () => {
        setShowDatabasePopup(true);
    };

    const handleDatabaseMenuClick = async () => {
        setShowDatabasePopup(false);
        await fetchAllDatabases();
        setShowDatabaseModal(true);
    };

    const closeDatabasePopup = () => {
        setShowDatabasePopup(false);
    };

    const closeDatabaseModal = () => {
        setShowDatabaseModal(false);
    };

    const handleDatabaseSelect = () => {
        setChatId(null);
        localStorage.removeItem("chatId");
        setMessages([]);
        setHasSubmitted(false);
        setShowDatabaseModal(false);
        navigate("/predictive-analysis");
    };

    const createChatMutation = useMutation({
        mutationFn: (payload: any) => axiosInstance.post(`${import.meta.env.VITE_API_AUTH_URL}/predictiveanalysis`, payload),
        onSuccess: (response) => {
            queryClient.invalidateQueries({ queryKey: ["userchat"] });
            const data = response.data;
            const assistantMessage: ChatMessage = {
                id: uuidv4(),
                type: "assistant",
                content: data?.response_text || data?.summary || "Here is the predictive overview.",
                timestamp: new Date(),
                data: data,
            };
            setMessages((prev) => [...prev, assistantMessage]);
        },
        onError: (error: any) => {
            const msg =
                error.response?.data?.details?.error ||
                error.response?.data?.error ||
                "Analysis failed. Please try again.";
            setMessages((prev) => [...prev, { id: uuidv4(), type: "assistant", content: msg, timestamp: new Date() }]);
        },
        onSettled: () => setIsLoading(false),
    });

    const handleSubmit = async (questionParam?: string) => {
        const query = questionParam || input.trim();
        if (!query) return;

        if (selectedDatabases.length === 0) {
            toast({
                title: "Database Required",
                description: "Select a database first.",
                variant: "destructive"
            });
            return;
        }

        const userMessage: ChatMessage = {
            id: uuidv4(),
            type: "user",
            content: query,
            timestamp: new Date(),
        };

        setMessages((prev) => [...prev, userMessage]);
        setInput("");
        setHasSubmitted(true);
        setIsLoading(true);

        let currentChatId = chatId || uuidv4();
        if (!chatId) {
            setChatId(currentChatId);
            localStorage.setItem("chatId", currentChatId);
            navigate({ search: `?chatId=${currentChatId}` });
        }

        createChatMutation.mutate({
            pk_id: selectedDatabases[0].pk_id,
            chat_id: currentChatId,
            question: query
        });
    };

    const handleMicClick = () => {
        if (!recognitionRef.current) return;
        if (!listening) {
            recognitionRef.current.start();
            setListening(true);
        } else {
            recognitionRef.current.stop();
            setListening(false);
        }
    };

    const renderDatabasePopup = () => (
        <>
            <div className="fixed inset-0 z-10" onClick={closeDatabasePopup} />
            <div className="absolute bottom-full mb-2 left-0 w-56 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg shadow-xl z-20 py-2 border border-gray-200 dark:border-gray-700">
                <button
                    onClick={handleDatabaseMenuClick}
                    className="flex items-center gap-3 w-full px-4 py-3 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors text-left"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-database"><ellipse cx="12" cy="5" rx="9" ry="3" /><path d="M3 5V19A9 3 0 0 0 21 19V5" /><path d="M3 12A9 3 0 0 0 21 12" /></svg>
                    <span className="text-sm">Select database</span>
                </button>
            </div>
        </>
    );

    return (
        <div className={`flex w-full transition-all duration-300 h-[calc(100vh-4rem)] overflow-hidden ${isDark ? 'bg-black' : 'bg-gray-50'}`}>
            <div className="flex flex-col flex-1 min-w-0 h-[calc(100vh-4rem)] overflow-hidden">
                <div className="flex-1 flex flex-col overflow-y-auto no-scrollbar">
                    <ChatContainer
                        hasSubmitted={hasSubmitted}
                        isDark={isDark}
                        title="Predictive Analysis"
                        description="Ask deep analytical questions or request future predictions based on your database history. Our AI will analyze historical patterns to provide meaningful insights."
                        messagesEndRef={messagesEndRef}
                        initialContent={
                            <div className="flex flex-col items-center w-full">
                                <ChatInput
                                    variant="centered"
                                    value={input}
                                    onChange={setInput}
                                    onSubmit={handleSubmit}
                                    onMicClick={handleMicClick}
                                    onPlusClick={handlePlusClick}
                                    isLoading={isLoading}
                                    isListening={listening}
                                    isDark={isDark}
                                    showBulb={false}
                                    showDatabasePopup={showDatabasePopup}
                                    renderDatabasePopup={renderDatabasePopup}
                                    placeholder="Ask for predictions or deep analysis..."
                                />
                            </div>
                        }
                    >
                        {messages.map((msg) => (
                            <ChatMessageItem
                                key={msg.id}
                                id={msg.id}
                                type={msg.type}
                                content={msg.content}
                                timestamp={msg.timestamp}
                                isDark={isDark}
                            />
                        ))}
                        {isLoading && <ThinkingMessage isDark={isDark} />}
                    </ChatContainer>
                </div>

                <div className="shrink-0 left-0 right-0 z-20 pointer-events-none">
                    <div className={`pt-0 px-4 sm:px-6 pointer-events-auto bg-gradient-to-t ${isDark ? 'from-black via-black/95' : 'from-gray-50 via-gray-50/95'} to-transparent`}>
                        {hasSubmitted && (
                            <div className="max-w-4xl mx-auto w-full mb-1">
                                <ChatInput
                                    variant="bottom"
                                    value={input}
                                    onChange={setInput}
                                    onSubmit={handleSubmit}
                                    onMicClick={handleMicClick}
                                    onPlusClick={handlePlusClick}
                                    isLoading={isLoading}
                                    isListening={listening}
                                    isDark={isDark}
                                    showBulb={false}
                                    showDatabasePopup={showDatabasePopup}
                                    renderDatabasePopup={renderDatabasePopup}
                                    placeholder="Ask a follow-up question..."
                                />
                            </div>
                        )}
                        <div className={`w-full border-t p-2 backdrop-blur-sm ${isDark ? 'border-gray-700 bg-black' : 'border-gray-200 bg-white'}`}>
                            <DatabaseSelector isDark={isDark} />
                        </div>
                    </div>
                </div>
            </div>

            <DatabaseSelectionModal
                isOpen={showDatabaseModal}
                onClose={closeDatabaseModal}
                isDark={isDark}
                onSelect={handleDatabaseSelect}
            />
        </div>
    );
};

export default MainPredictiveAnalysis;
