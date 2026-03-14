import { cn } from "@/lib/utils";
import { useTheme } from "@/components/ui/themeProvider";
import { useToast } from "@/components/ui/use-toast";
import { axiosInstance, useAuth } from "@/contexts/AuthContext";
import { RegisteredDatabase, useDatabaseSelection } from "@/contexts/DatabaseSelectionContext";
import { analyticalQuestions } from "@/lib/questionsData";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Database, Maximize2, MoreHorizontal } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from 'react-router-dom';
import { v4 as uuidv4 } from "uuid";
import ChartModal from "./ChartModal";
import DynamicChart from "./DynamicChart";
import SuggestedQuestions from "./SuggestedQuestions";
import SuggestedQuestionsSidebar from "./SuggestedQuestionsSidebar";
import ChatContainer from "./chat/ChatContainer";
import ChatMessageItem from "./chat/ChatMessageItem";
import ThinkingMessage from "./chat/ThinkingMessage";
import DatabaseSelector from "./database/DatabaseSelector";
import DatabaseSelectionModal from "./modals/DatabaseSelectionModal";
import { SuggestedQuestionsModal } from "./modals/SuggestedQuestionsModal";
import ChatInput from "./ui/ChatInput";
import ChatErrorSuggestions from "./ChatErrorSuggestions";

interface ChartResponse {
  chart_type: string;
  data: Array<{
    data_series: Array<{
      name: string;
      values: (string | number)[];
    }>;
    labels: (string | number)[];
  }> | {
    data_series: Array<{
      name: string;
      values: (string | number)[];
    }>;
    labels: (string | number)[];
  };
  question: string;
  summary: string;
  user_id: string;
  title?: string;
  chat_id?: string;
  status?: boolean;
  generated_query?: string;
}

interface ChatMessage {
  id: string;
  type: "user" | "assistant";
  content: string;
  timestamp: Date;
  data?: ChartResponse;
  suggested_questions?: string[];
  predefined_questions_by_db?: any[];
  suggested_questions_by_db?: any[];
  chat_type?: string;
}

type DatabaseType = "mysql" | "postgres" | "mongodb" | "mssql" | "mariadb";

// ThinkingMessage and internal rendering logic extracted to shared components

const normalizeSuggestions = (details: any) => {
  let suggested_questions = details?.suggested_questions || [];
  let suggested_questions_by_db = details?.suggested_questions_by_db || [];
  let predefined_questions_by_db = details?.predefined_questions_by_db || [];

  // Handle flat suggested_questions_by_db
  if (Array.isArray(suggested_questions_by_db) && suggested_questions_by_db.length > 0) {
    const firstItem = suggested_questions_by_db[0];
    if (firstItem && typeof firstItem === 'object' && 'question' in firstItem && !('db_name' in firstItem)) {
      suggested_questions = [...suggested_questions, ...suggested_questions_by_db];
      suggested_questions_by_db = [];
    }
  }

  // Handle flat predefined_questions_by_db
  if (Array.isArray(predefined_questions_by_db) && predefined_questions_by_db.length > 0) {
    const firstItem = predefined_questions_by_db[0];
    // Check if it's a flat array of {question: "..."} objects
    if (firstItem && typeof firstItem === 'object' && 'question' in firstItem && !('db_name' in firstItem)) {
      predefined_questions_by_db = [{
        db_connection_id: "default",
        predefined_questions: {
          talksight: predefined_questions_by_db
        }
      }];
    }
  }

  return {
    suggested_questions,
    suggested_questions_by_db,
    predefined_questions_by_db,
    chat_type: details?.chat_type
  };
};

const MainTalkSight = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [loadHistory, setLoadHistory] = useState(false);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [showDatabasePopup, setShowDatabasePopup] = useState(false);
  const [showDatabaseModal, setShowDatabaseModal] = useState(false);
  const { selectedDatabases, allDatabases, isLoadingDatabases, fetchAllDatabases, selectDatabase, deselectDatabase, clearSelection } = useDatabaseSelection();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [isAtBottom, setIsAtBottom] = useState(true);
  const recognitionRef = useRef<any>(null);
  const [chatId, setChatId] = useState<string | null>(null);
  const urlChatId = searchParams.get('chatId');
  const queryClient = useQueryClient();
  const { theme } = useTheme();
  const [selectedChartConfig, setSelectedChartConfig] = useState<any | null>(null);
  const [isChartModalOpen, setIsChartModalOpen] = useState(false);
  const [chartModalTitle, setChartModalTitle] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const [isBulbActive, setIsBulbActive] = useState(false);
  const [showSuggestModal, setShowSuggestModal] = useState(false);
  const isDark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const isSuperAdmin = user?.email === 'superadmin@gmail.com';

  const createChatMutation = useMutation({
    mutationFn: (payload: any) => {
      return axiosInstance.post(`${import.meta.env.VITE_API_AUTH_URL}/talk/talksight`, payload);
    },
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ["userchat"] });

      const data = response.data;

      if (data?.error) {
        const suggestions = normalizeSuggestions(data.details);
        const errorMessage: ChatMessage = {
          id: (Date.now() + 1).toString(),
          type: "assistant",
          content: data.details?.error || data.error,
          timestamp: new Date(),
          suggested_questions: suggestions.suggested_questions,
          predefined_questions_by_db: suggestions.predefined_questions_by_db,
          suggested_questions_by_db: suggestions.suggested_questions_by_db,
          chat_type: suggestions.chat_type || 'talksight',
        };
        setMessages((prev) => [...prev, errorMessage]);
        return;
      }

      const assistantMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        type: "assistant",
        content: data?.summary
          ? data.summary
          : "Visualization generated successfully.",
        timestamp: new Date(),
        data: data,
      };
      setMessages((prev) => [...prev, assistantMessage]);
    },
    onError: (error: any) => {
      console.error("Error:", error);
      const suggestions = normalizeSuggestions(error.response?.data?.details);
      const errorMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        type: "assistant",
        content:
          error.response?.data?.details?.error ||
          error.response?.data?.error ||
          "Failed to fetch data. Please try again.",
        timestamp: new Date(),
        suggested_questions: suggestions.suggested_questions,
        predefined_questions_by_db: suggestions.predefined_questions_by_db,
        suggested_questions_by_db: suggestions.suggested_questions_by_db,
        chat_type: suggestions.chat_type || 'talksight',
      };
      setMessages((prev) => [...prev, errorMessage]);

      //       toast({
      //         title: "Error",
      //         description:
      //           error.response?.data?.details?.error ||
      //           error.response?.data?.error ||
      //           "Failed to fetch data. Please try again.",
      //         variant: "destructive",
      //       });
    },
    onSettled: () => setIsLoading(false),
  });

  const userId = user?.id || "";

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
      recognitionRef.current.onerror = (event: any) => {
        console.error('Speech recognition error', event.error);
        setListening(false);
      };
    }
  }, []);

  useEffect(() => {
    const storedChatId = localStorage.getItem("chatId");

    if (urlChatId) {
      setChatId(urlChatId);
      localStorage.setItem('chatId', urlChatId);
      if (urlChatId !== chatId) {
        setLoadHistory(true);
      }
    } else {
      localStorage.removeItem('chatId');
      setChatId(null);
      setLoadHistory(false);
      setMessages([]);
      setHasSubmitted(false);
    }
  }, [urlChatId, navigate, chatId]);

  useEffect(() => {
    if (chatId && loadHistory) {
      setMessages([]);
      setHasSubmitted(true);
      fetchChatHistory();
      setLoadHistory(false);
    }
  }, [chatId, loadHistory]);

  const fetchChatHistory = async () => {
    if (!chatId || !user?.id) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setMessages([]);
    try {
      const payload = {
        user_id: user.id,
        chat_id: chatId,
      };

      const { data } = await axiosInstance.post(
        `${import.meta.env.VITE_API_AUTH_URL}/chatHistory`,
        payload
      );

      if (data?.status && Array.isArray(data.chat_history)) {
        const historyMessages: ChatMessage[] = [];
        data.chat_history.forEach((item: any) => {
          historyMessages.push({
            id: uuidv4(),
            type: "user",
            content: item.question,
            timestamp: new Date(item.timestamp),
          });

          const answer = item.answer as any;
          let content = "Response not available.";
          let chartData: ChartResponse | undefined;

          if (answer && typeof answer === "object") {
            if (answer.summary) {
              content = answer.summary;
              if (answer.chart_type && answer.data) {
                chartData = {
                  chart_type: answer.chart_type,
                  data: answer.data,
                  question: item.question,
                  summary: answer.summary,
                  user_id: answer.user_id || user.id,
                  title: answer.title,
                  generated_query: answer.generated_query || item.generated_query,
                };
              }
            } else if (answer.execution_result?.error) {
              content = answer.execution_result.error;
            } else if (answer.error) {
              content = answer.error;
            }
          }

          const suggestions = normalizeSuggestions(answer?.details);

          historyMessages.push({
            id: uuidv4(),
            type: "assistant",
            content,
            timestamp: new Date(item.timestamp),
            data: chartData,
            suggested_questions: suggestions.suggested_questions,
            suggested_questions_by_db: suggestions.suggested_questions_by_db,
            predefined_questions_by_db: suggestions.predefined_questions_by_db,
            chat_type: suggestions.chat_type || 'talksight',
          });
        });

        setMessages(historyMessages);
        setHasSubmitted(true);
      } else {
        toast({
          title: "Info",
          description: "No history found for this chat.",
        });
        setMessages([]);
        setHasSubmitted(true);
      }
    } catch (error: any) {
      console.error("Error fetching chat history:", error);
      toast({
        title: "Error",
        description: error.response?.data?.message || "Failed to load chat history",
        variant: "destructive",
      });
      setMessages([]);
      setHasSubmitted(true);
    } finally {
      setIsLoading(false);
    }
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

  const handleBulbClick = useCallback(() => {
    if (isBulbActive) return;
    setIsBulbActive(true);
    setShowSuggestModal(true);
    setTimeout(() => setIsBulbActive(false), 300);
  }, [isBulbActive]);

  const handleSubmit = async (questionParam?: string) => {
    const query = questionParam || input.trim();
    if (!query) return;

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      type: "user",
      content: query,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setHasSubmitted(true);
    setIsLoading(true);

    try {
      if (!selectedDatabases.length) {
        toast({
          title: "Select a database",
          description: "Choose a database before asking questions.",
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      let currentChatId = chatId;
      if (!currentChatId) {
        currentChatId = uuidv4();
        setChatId(currentChatId);
        localStorage.setItem("chatId", currentChatId);
        navigate({ search: `?chatId=${currentChatId}` });
      }

      const payload = {
        pk_id: selectedDatabases[0].pk_id,
        chat_id: currentChatId,
        question: query,
      };

      createChatMutation.mutate(payload);
    } catch (error) {
      console.error("Unexpected Error:", error);
      setIsLoading(false);
    }
  };

  const renderChart = (messageData: ChartResponse) => {
    if (!messageData) return null;

    const chartConfig = {
      chart_type: messageData.chart_type as any,
      data: messageData.data,
    };

    const openChartModal = () => {
      setSelectedChartConfig(chartConfig);
      setChartModalTitle(messageData.title || "Chart View");
      setIsChartModalOpen(true);
    };

    return (
      <div
        className={`relative group rounded-lg p-0 m-2 border ${isDark
          ? "border-gray-700 bg-gray-900/50"
          : "border-gray-200 bg-white/50"
          }`}
      >
        {messageData.title && (
          <h4 className={`text-xs font-medium mb-2 px-4 pt-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>
            {messageData.title}
          </h4>
        )}
        {/* {messageData.generated_query && (
          <GeneratedQueryViewer query={messageData.generated_query} />
        )} */}
        <DynamicChart chartConfig={chartConfig} height={285} />

        <button
          onClick={openChartModal}
          className={`absolute top-2 ${isSuperAdmin ? "right-12" : "right-2"} p-2 rounded-lg opacity-0 group-hover:opacity-100 transition-all duration-200 ${isDark
            ? "bg-gray-800/80 hover:bg-gray-700 text-white"
            : "bg-white/80 hover:bg-gray-100 text-gray-700"
            } shadow-lg backdrop-blur-sm`}
          title="Expand chart"
        >
          <Maximize2 size={16} />
        </button>
      </div>
    );
  };
  const renderMessage = (message: ChatMessage, index: number) => {
    const isUser = message.type === "user";
    const isLatest = index === messages.length - 1;

    const extraContent = (
      <div className="w-full">
        {!isUser && message.data && (
          <div className="mb-2 w-full">
            {renderChart(message.data)}
          </div>
        )}
      </div>
    );

    const inlineActions = !isUser && isLatest && ((message.suggested_questions && message.suggested_questions.length > 0) ||
      (message.predefined_questions_by_db && message.predefined_questions_by_db.length > 0) ||
      (message.suggested_questions_by_db && message.suggested_questions_by_db.length > 0)) ? (
      <ChatErrorSuggestions
        questions={message.suggested_questions || []}
        onSelect={(q) => {
          setMessages(prev => prev.map(m => m.id === message.id ? { ...m, suggested_questions: [] } : m));
          handleSubmit(q);
        }}
        isDark={isDark}
        predefined_questions_by_db={message.predefined_questions_by_db}
        suggested_questions_by_db={message.suggested_questions_by_db}
        chat_type={message.chat_type}
      />
    ) : undefined;

    return (
      <ChatMessageItem
        key={message.id}
        id={message.id}
        type={message.type}
        content={message.content}
        timestamp={message.timestamp}
        isDark={isDark}
        extraContent={extraContent}
        inlineActions={inlineActions}
      />
    );
  };

  const handlePlusClick = () => {
    setShowDatabasePopup(true);
  };

  const renderDatabasePopup = () => (
    <>
      <div
        className="fixed inset-0 z-10"
        onClick={closeDatabasePopup}
      />

      <div
        className="absolute bottom-full mb-2 left-0 w-56
         bg-white dark:bg-gray-800
         text-gray-900 dark:text-white
         rounded-lg shadow-xl z-20 py-2 border border-gray-200 dark:border-gray-700"
      >
        <button
          onClick={handleDatabaseMenuClick}
          className="flex items-center gap-3 w-full px-4 py-3
           hover:bg-gray-100 dark:hover:bg-gray-700
           transition-colors text-left"
        >
          <Database size={16} />
          <span className="text-sm">Select database</span>
        </button>
        <button
          onClick={closeDatabasePopup}
          className="flex items-center gap-3 w-full px-4 py-3 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors text-left opacity-50 border-t border-gray-200 dark:border-gray-700 mt-1"
          disabled
        >
          <MoreHorizontal size={16} />
          <span className="text-sm">More</span>
          <ChevronRight size={16} className="ml-auto" />
        </button>
      </div>
    </>
  );

  const handleDatabaseMenuClick = async () => {
    setShowDatabasePopup(false);
    await fetchAllDatabases();
    setShowDatabaseModal(true);
  };

  const handleDatabaseSelect = (database: RegisteredDatabase) => {
    setChatId(null);
    localStorage.removeItem("chatId");
    setMessages([]);
    setHasSubmitted(false);
    navigate("/talksight");
  };
  const closeDatabasePopup = () => {
    setShowDatabasePopup(false);
  };

  const closeDatabaseModal = () => {
    setShowDatabaseModal(false);
  };
  const handleScroll = useCallback(() => {
    setIsAtBottom(true);
  }, []);

  useEffect(() => {
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
    };
  }, [handleScroll]);

  return (
    <div className={`flex w-full transition-all duration-300 h-[calc(100vh-4rem)] overflow-hidden ${isDark ? 'bg-black' : 'bg-gray-50'}`}>
      <div className="flex flex-col flex-1 min-w-0 h-[calc(100vh-4rem)] overflow-hidden">
        <div className="flex-1 flex flex-col overflow-y-auto no-scrollbar">
          <ChatContainer
            hasSubmitted={hasSubmitted}
            isDark={isDark}
            title="TalkSight AI"
            description="Engage in intelligent conversations with your structured data. Ask complex questions and receive precise, context-aware answers in seconds."
            messagesEndRef={messagesEndRef}
            initialContent={
              <div className="flex flex-col items-center w-full">
                <ChatInput
                  variant="centered"
                  value={input}
                  onChange={setInput}
                  onSubmit={handleSubmit}
                  onMicClick={handleMicClick}
                  onBulbClick={handleBulbClick}
                  onPlusClick={handlePlusClick}
                  isLoading={isLoading}
                  isListening={listening}
                  isBulbActive={isBulbActive}
                  isDark={isDark}
                  showDatabasePopup={showDatabasePopup}
                  renderDatabasePopup={renderDatabasePopup}
                  placeholder="Ask anything about your data..."
                />
                <div className="w-full mt-2">
                  <SuggestedQuestions
                    onQuestionSelect={(q) => {
                      setInput(q);
                      setTimeout(() => handleSubmit(q), 0);
                    }}
                    isDark={isDark}
                  />
                </div>
              </div>
            }
          >
            {messages.map((msg, idx) => renderMessage(msg, idx))}
            {isLoading && <ThinkingMessage isDark={isDark} />}
          </ChatContainer>
        </div>

        {/* Bottom Input Area - always at viewport bottom via flex-col layout */}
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
                  onBulbClick={handleBulbClick}
                  onPlusClick={handlePlusClick}
                  isLoading={isLoading}
                  isListening={listening}
                  isBulbActive={isBulbActive}
                  isDark={isDark}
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

      <SuggestedQuestionsModal
        isOpen={showSuggestModal}
        onClose={() => setShowSuggestModal(false)}
        onSelect={(q) => {
          setInput(q);
          setTimeout(() => handleSubmit(q), 0);
        }}
        isDark={isDark}
      />

      <DatabaseSelectionModal
        isOpen={showDatabaseModal}
        onClose={closeDatabaseModal}
        isDark={isDark}
        onSelect={handleDatabaseSelect}
      />

      {
        selectedChartConfig && (
          <ChartModal
            isOpen={isChartModalOpen}
            onClose={() => setIsChartModalOpen(false)}
            chartConfig={selectedChartConfig}
            title={chartModalTitle}
          />
        )
      }

      {/*  {
        hasSubmitted && (
          <SuggestedQuestionsSidebar
            questions={analyticalQuestions}
            onQuestionClick={(question) => {
              setInput(question);
              handleSubmit(question);
            }}
            isLoading={isLoading}
          />
        )
      } */}
      <SuggestedQuestionsSidebar
        onQuestionClick={(question) => {
          setInput(question);
          handleSubmit(question);
        }}
        isLoading={isLoading}
      // You can keep showing it always, or...
      // className={hasSubmitted ? "opacity-100" : "opacity-70"} // optional visual hint
      />
    </div >
  );
};

export default MainTalkSight;