import { useTheme } from "@/components/ui/themeProvider";
import { useToast } from "@/components/ui/use-toast";
import { axiosInstance, useAuth } from "@/contexts/AuthContext";
import { RegisteredDatabase, useDatabaseSelection } from "@/contexts/DatabaseSelectionContext";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toJpeg, toPng } from 'html-to-image';
import html2canvas from 'html2canvas';
import { AlertCircle, Bot, ChevronRight, Database, Download, Maximize2, MoreHorizontal, User } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from 'react-router-dom';
import { v4 as uuidv4 } from "uuid";
import ChartModal from './ChartModal';
import ChatErrorSuggestions from "./ChatErrorSuggestions";
import DatabaseSelector from "./database/DatabaseSelector";
import DynamicChart from "./DynamicChart";
import Logo from "./Logo";
import DatabaseSelectionModal from "./modals/DatabaseSelectionModal";
import { SuggestedQuestionsModal } from "./modals/SuggestedQuestionsModal";
import SuggestedQuestions from "./SuggestedQuestions";
import SuggestedQuestionsSidebar from "./SuggestedQuestionsSidebar";
import ChatInput from "./ui/ChatInput";
interface DataSeries {
  name: string;
  values: (string | number)[];
}

interface ChartData {
  labels?: (string | number)[];
  data_series?: DataSeries[];
  columns?: string[];
  rows?: Record<string, any>[];
}

interface ChartConfig {
  chart_type:
  | "bar"
  | "stacked_bar"
  | "grouped_bar"
  | "line"
  | "pie"
  | "trendline"
  | "table"
  | "card"
  data: ChartData[];
  description?: string;
  title?: string;
}

interface APIResponse {
  details: any;
  dashboard_data?: {
    charts: ChartConfig[];
  };
  charts?: ChartConfig[]; // For backward compatibility
  response_text?: string;
  audio_url?: string;
  data?: any;
  chart_type?: string;
  summary?: string;
  chat_id?: string;
  pk_id?: number;
  question?: string;
  status?: boolean;
  table_used?: string;
  error?: string;
}

type DatabaseType = "mysql" | "postgres" | "mongodb" | "mssql" | "mariadb";

interface ChatMessage {
  id: string;
  type: "user" | "assistant";
  content: string;
  timestamp: Date;
  data?: APIResponse;
  suggested_questions?: string[];
  predefined_questions_by_db?: any[];
  suggested_questions_by_db?: any[];
  chat_type?: string;
}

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
          dashboard: predefined_questions_by_db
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

const ThinkingMessage = ({ isDark }: { isDark: boolean }) => {
  const [dots, setDots] = useState("");

  useEffect(() => {
    const interval = setInterval(() => {
      setDots((prev) => {
        if (prev.length >= 3) return "";
        return prev + ".";
      });
    }, 500);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex gap-3 mb-4 justify-start animate-fade-in">
      <div className={`flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center shadow-lg relative overflow-hidden`}>
        <div className={`absolute inset-0 bg-gradient-to-t ${isDark ? 'from-[#00437A] via-[#1E5C99] to-[#FD8100]' : 'from-[#00437A] via-[#3C7CC0] to-[#FD8100]'} bg-[length:200%_200%] rounded-lg`}
          style={{ backgroundSize: '200% 200%', animation: 'gradientMove 5s ease infinite' }}
        ></div>
        <Bot size={16} className="text-white relative z-10" />
      </div>
      <div className="max-w-4xl">
        <div className={`backdrop-blur-sm  shadow-lg rounded-lg px-3 py-2`} >
          <div className="flex items-center gap-3">
            <div className="flex space-x-2">
              <div className="w-2.5 h-2.5 rounded-full bg-[#00437A] animate-bounce-dot"></div>
              <div className="w-2.5 h-2.5 rounded-full bg-[#00437A] animate-bounce-dot" style={{ animationDelay: '0.15s' }}></div>
              <div className="w-2.5 h-2.5 rounded-full bg-[#00437A] animate-bounce-dot" style={{ animationDelay: '0.3s' }}></div>
            </div>
          </div>
        </div>
      </div>
      <style>{`@keyframes gradientMove {0% { background-position: 50% 100%; }50% { background-position: 50% 0%; }100% { background-position: 50% 100%; }}@keyframes bounceDot {0%, 80%, 100% { transform: translateY(0); }40% { transform: translateY(-6px); }}.animate-bounce-dot {animation: bounceDot 1s infinite ease-in-out;}`}</style>
    </div>
  );
};

const MainDynamicDashboard = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { theme } = useTheme();
  const [loadHistory, setLoadHistory] = useState(false);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [showDatabasePopup, setShowDatabasePopup] = useState(false);
  const [showDatabaseModal, setShowDatabaseModal] = useState(false);
  const { selectedDatabases, allDatabases, isLoadingDatabases, fetchAllDatabases, selectDatabase } = useDatabaseSelection();
  const selectedDatabase = selectedDatabases[0] || null;
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const [chatId, setChatId] = useState<string | null>(null);
  const urlChatId = searchParams.get('chatId');
  const queryClient = useQueryClient();
  const [selectedChartConfig, setSelectedChartConfig] = useState<ChartConfig | null>(null);
  const [isChartModalOpen, setIsChartModalOpen] = useState(false);
  const [chartModalTitle, setChartModalTitle] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const [isBulbActive, setIsBulbActive] = useState(false);
  const [showSuggestModal, setShowSuggestModal] = useState(false);
  const [showSidebar, setShowSidebar] = useState(false);
  const [isDownloadingDashboard, setIsDownloadingDashboard] = useState<string | null>(null);

  const userId = user?.id || "";

  const dbTypes: DatabaseType[] = [
    "mysql",
    "postgres",
    "mongodb",
    "mssql",
    "mariadb",
  ];

  const dbTypeColors = {
    mysql: "bg-orange-500",
    postgres: "bg-blue-600",
    mongodb: "bg-green-600",
    mssql: "bg-red-600",
    mariadb: "bg-purple-600",
  };

  const dbTypeNames = {
    mysql: "MySQL",
    postgres: "PostgreSQL",
    mongodb: "MongoDB",
    mssql: "MS SQL",
    mariadb: "MariaDB",
  };
  const safeParseApiResponse = (data: any): any => {
    try {
      if (typeof data === 'object' && data !== null) {
        return data;
      }

      if (typeof data === 'string') {
        let cleanedData = data
          .replace(/\\n/g, '')
          .replace(/\\"/g, '"')
          .replace(/"\s*{\s*"/g, '{"')
          .trim();

        if (cleanedData.startsWith('"') && cleanedData.endsWith('"')) {
          cleanedData = cleanedData.slice(1, -1);
        }

        return JSON.parse(cleanedData);
      }

      return data;
    } catch (error) {
      console.error('Failed to parse API response:', error);
      return null;
    }
  };

  const ErrorMessage: React.FC<{ error: string; onRetry?: () => void }> = ({ error, onRetry }) => {
    return (
      <div className="flex flex-col items-center justify-center p-6 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
        <div className="text-red-600 dark:text-red-400 mb-2">
          <AlertCircle size={24} />
        </div>
        <h3 className="text-lg font-semibold text-red-800 dark:text-red-200 mb-2">
          Something went wrong
        </h3>
        <p className="text-sm text-red-600 dark:text-red-400 text-center mb-4">
          {error}
        </p>
        {onRetry && (
          <button
            onClick={onRetry}
            className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
          >
            Try Again
          </button>
        )}
      </div>
    );
  };
  const createChatMutation = useMutation({
    mutationFn: (payload: any) => {
      return axiosInstance.post(
        `${import.meta.env.VITE_API_AUTH_URL}/dynamicdashboard`,
        payload
      );
    },
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ["userchat"] });

      try {
        const data = safeParseApiResponse(response.data);

        if (!data) {
          throw new Error("Invalid response format received from server");
        }

        if (data?.error || data?.details?.error) {
          const errorText = data.error || data.details?.error || "An unknown error occurred.";
          const suggestions = normalizeSuggestions(data.details);

          const errorMessage: ChatMessage = {
            id: (Date.now() + 1).toString(),
            type: "assistant",
            content: errorText,
            timestamp: new Date(),
            suggested_questions: suggestions.suggested_questions,
            suggested_questions_by_db: suggestions.suggested_questions_by_db,
            predefined_questions_by_db: suggestions.predefined_questions_by_db,
            chat_type: suggestions.chat_type || 'dashboard',
          };
          setMessages((prev) => [...prev, errorMessage]);
          return;
        }

        if (data.dashboard_data?.charts && !Array.isArray(data.dashboard_data.charts)) {
          throw new Error("Invalid chart data structure");
        }

        const assistantMessage: ChatMessage = {
          id: (Date.now() + 1).toString(),
          type: "assistant",
          content: data?.response_text || data?.summary || "Here's your data visualization.",
          timestamp: new Date(),
          data: data,
        };

        setMessages((prev) => [...prev, assistantMessage]);

        if (data?.audio_url) {
          playAudioFromUrl(data.audio_url);
        }
      } catch (parseError) {
        console.error("Error parsing API response:", parseError);

        const errorMessage: ChatMessage = {
          id: (Date.now() + 1).toString(),
          type: "assistant",
          content: "Sorry, I received an invalid response from the server. Please try again.",
          timestamp: new Date(),
        };
        setMessages((prev) => [...prev, errorMessage]);

        toast({
          title: "Parse Error",
          description: "Invalid response format. Please try again.",
          variant: "destructive",
        });
      }
    },
    onError: (error: any) => {
      console.error("API Error:", error);

      let errorMessage = "Failed to fetch data. Please try again.";

      if (error.response?.status === 400) {
        errorMessage = "Invalid request. Please check your query and try again.";
      } else if (error.response?.data?.details?.error) {
        errorMessage = error.response.data.details.error;
      } else if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      } else if (error.response?.data?.error) {
        errorMessage = error.response.data.error;
      }

      const suggestions = normalizeSuggestions(error.response?.data?.details);

      const chatErrorMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        type: "assistant",
        content: errorMessage,
        timestamp: new Date(),
        suggested_questions: suggestions.suggested_questions,
        suggested_questions_by_db: suggestions.suggested_questions_by_db,
        predefined_questions_by_db: suggestions.predefined_questions_by_db,
        chat_type: suggestions.chat_type || 'dashboard',
      };
      setMessages((prev) => [...prev, chatErrorMessage]);

      // toast({
      //   title: "Error",
      //   description: errorMessage,
      //   variant: "destructive",
      // });
    },
    onSettled: () => setIsLoading(false),
  });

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

  // Auto-scroll to bottom when messages change or loading starts
  useEffect(() => {
    if (isLoading || messages.length > 0) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [isLoading, messages]);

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

          const answer = item.answer;
          let content = "Response not available.";
          let apiData: APIResponse | undefined;
          let suggestedQuestions: string[] | undefined;
          let suggestedQuestionsByDb: any[] | undefined;
          let predefinedQuestionsByDb: any[] | undefined;
          let chatType: string | undefined;

          if (answer && typeof answer === "object") {
            const suggestions = normalizeSuggestions(answer.details || answer.execution_result?.details);

            if (answer.error) {
              content = answer.error;
            } else if (answer.response_text) {
              content = answer.response_text;
            } else if (answer.summary) {
              content = answer.summary;
            } else if (answer.dashboard_data || answer.charts || answer.chart_type || answer.data) {
              content = "Here's your data visualization.";
            } else if (answer.execution_result?.error) {
              content = answer.execution_result.error;
            }

            suggestedQuestions = suggestions.suggested_questions;
            suggestedQuestionsByDb = suggestions.suggested_questions_by_db;
            predefinedQuestionsByDb = suggestions.predefined_questions_by_db;
            chatType = suggestions.chat_type || (answer.execution_result?.details?.chat_type || answer.details?.chat_type || 'dashboard');

            apiData = {
              ...answer,
              generated_query: answer.generated_query || item.generated_query
            };
          }

          historyMessages.push({
            id: uuidv4(),
            type: "assistant",
            content,
            timestamp: new Date(item.timestamp),
            data: apiData,
            suggested_questions: suggestedQuestions,
            suggested_questions_by_db: suggestedQuestionsByDb,
            predefined_questions_by_db: predefinedQuestionsByDb,
            chat_type: chatType,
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



  const playAudioFromUrl = async (relativeUrl: string) => {
    try {
      const audio = new Audio(
        `${process.env.NEXT_PUBLIC_AUTH_API_URL}/${relativeUrl}`
      );
      await audio.play();
    } catch (err) {
      console.error("Failed to play audio:", err);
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

  const handleBulbClick = () => {
    if (isBulbActive) return;
    setIsBulbActive(true);
    setShowSuggestModal(true);
    setTimeout(() => setIsBulbActive(false), 300);
  };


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

    if (!selectedDatabase) {
      toast({
        title: "Select a Database",
        description: "Please select a database before asking questions.",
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
      pk_id: selectedDatabase?.pk_id || null,
      chat_id: currentChatId,
      question: query,
    };

    createChatMutation.mutate(payload);
  };

  const downloadDashboard = async (containerId: string, format: 'png' | 'jpg' = 'png') => {
    const element = document.getElementById(containerId);
    if (!element) return;

    setIsDownloadingDashboard(containerId);
    try {
      // Ensure charts are rendered
      await new Promise(requestAnimationFrame);
      await new Promise((res) => setTimeout(res, 300));

      const isDarkTheme = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
      const bg = isDarkTheme ? '#111827' : '#ffffff';
      let dataUrl: string;

      if (format === 'png') {
        dataUrl = await toPng(element, {
          pixelRatio: 1,
          cacheBust: true,
          backgroundColor: bg,
          style: { backgroundColor: bg, padding: '20px' },
        });
      } else {
        dataUrl = await toJpeg(element, {
          pixelRatio: 1,
          cacheBust: true,
          backgroundColor: bg,
          style: { backgroundColor: bg, padding: '20px' },
          quality: 0.95,
        });
      }

      const link = document.createElement('a');
      link.download = `dashboard-${Date.now()}.${format}`;
      link.href = dataUrl;
      link.click();
    } catch (error) {
      console.error('Error downloading dashboard:', error);
      try {
        const canvas = await html2canvas(element, {
          background: theme === 'dark' ? '#111827' : '#ffffff',
          logging: false,
          useCORS: true,
          allowTaint: true,
        });
        const link = document.createElement('a');
        link.download = `dashboard-${Date.now()}.${format}`;
        link.href = canvas.toDataURL(`image/${format}`, 0.95);
        link.click();
      } catch (fallbackError) {
        console.error('Fallback error downloading dashboard:', fallbackError);
        toast({
          title: "Download failed",
          description: "Could not export the dashboard. Please try again.",
          variant: "destructive",
        });
      }
    } finally {
      setIsDownloadingDashboard(null);
    }
  };

  const renderChart = (messageData: any, messageId: string) => {
    if (!messageData) return null;

    const openChartModal = (chartConfig: ChartConfig, title: string) => {
      setSelectedChartConfig(chartConfig);
      setChartModalTitle(title);
      setIsChartModalOpen(true);
    };

    const dashboardContainerId = `dashboard-${messageId}`;
    const isDownloading = isDownloadingDashboard === dashboardContainerId;

    const DownloadButton = () => (
      <div className="flex justify-end mb-2">
        <div className="relative group/download">
          <button
            disabled={!!isDownloadingDashboard}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs transition-all duration-200 ${isDownloading
              ? 'opacity-50 cursor-not-allowed'
              : isDark
                ? 'bg-[#00437A] hover:bg-[#00325A] text-white'
                : 'bg-[#00437A] hover:bg-[#005499] text-white'
              } shadow-sm hover:shadow-md`}
          >
            <Download size={14} />
            <span className="font-medium">
              {isDownloading ? 'Downloading...' : 'Download Dashboard'}
            </span>
          </button>

          {/* Dropdown Menu */}
          {!isDownloadingDashboard && (
            <div className={`absolute right-0 top-full mt-1 w-32 rounded-lg shadow-xl opacity-0 invisible group-hover/download:opacity-100 group-hover/download:visible transition-all duration-200 z-10 ${isDark ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'
              } border`}>
              <button
                onClick={() => downloadDashboard(dashboardContainerId, 'png')}
                className={`w-full text-left px-3 py-2 text-xs hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors ${isDark ? 'text-white' : 'text-gray-900'
                  }`}
              >
                Save as PNG
              </button>
              <button
                onClick={() => downloadDashboard(dashboardContainerId, 'jpg')}
                className={`w-full text-left px-3 py-2 text-xs hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors ${isDark ? 'text-white' : 'text-gray-900'
                  }`}
              >
                Save as JPG
              </button>
            </div>
          )}
        </div>
      </div>
    );

    if (messageData.dashboard_data && Array.isArray(messageData.dashboard_data.charts)) {
      const cardCharts = messageData.dashboard_data.charts.filter(chart => chart.chart_type === 'card');
      const otherCharts = messageData.dashboard_data.charts.filter(chart => chart.chart_type !== 'card');

      return (
        <div className="mt-4 w-full">
          <DownloadButton />
          <div id={dashboardContainerId} className="space-y-4">
            {cardCharts.length > 0 && (
              <div className="relative group">
                <DynamicChart chartConfig={{
                  chart_type: 'card',
                  data: cardCharts.flatMap(chart => chart.data),
                  description: 'Key Metrics'
                }} />
                <button
                  onClick={() => openChartModal({
                    chart_type: 'card',
                    data: cardCharts.flatMap(chart => chart.data),
                    description: 'Key Metrics'
                  }, 'Key Metrics')}
                  className={`absolute top-2 right-2 p-2 rounded-lg opacity-0 group-hover:opacity-100 transition-all duration-200 ${isDark ? 'bg-gray-800/80 hover:bg-gray-700 text-white' : 'bg-white/80 hover:bg-gray-100 text-gray-700'
                    } shadow-lg backdrop-blur-sm`}
                  title="Expand chart"
                >
                  <Maximize2 size={16} />
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {otherCharts.map((chartConfig: ChartConfig, index: number) => (
                <div key={index} className={`relative group rounded-lg p-3 border ${isDark ? 'border-gray-700 bg-gray-900/50' : 'border-gray-200 bg-white/50'}`}>
                  {(chartConfig.title || chartConfig.description) && (
                    <h4 className={`text-xs font-medium mb-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>
                      {chartConfig.title || chartConfig.description}
                    </h4>
                  )}
                  <DynamicChart chartConfig={chartConfig} />
                  <button
                    onClick={() => openChartModal(chartConfig, chartConfig.description || `Chart ${index + 1}`)}
                    className={`absolute top-2 right-2 p-2 rounded-lg opacity-0 group-hover:opacity-100 transition-all duration-200 ${isDark ? 'bg-gray-800/80 hover:bg-gray-700 text-white' : 'bg-white/80 hover:bg-gray-100 text-gray-700'
                      } shadow-lg backdrop-blur-sm`}
                    title="Expand chart"
                  >
                    <Maximize2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      );
    }

    if ("charts" in messageData && Array.isArray(messageData.charts)) {
      const cardCharts = messageData.charts.filter(chart => chart.chart_type === 'card');
      const otherCharts = messageData.charts.filter(chart => chart.chart_type !== 'card');

      return (
        <div className="mt-4 w-full">
          <DownloadButton />
          <div id={dashboardContainerId} className="space-y-4">
            {cardCharts.length > 0 && (
              <div className={`relative group rounded-lg p-4 border ${isDark ? 'border-gray-700 bg-gray-900/50' : 'border-gray-200 bg-white/50'}`}>
                <DynamicChart chartConfig={{
                  chart_type: 'card',
                  data: cardCharts.flatMap(chart => chart.data),
                  description: 'Key Metrics'
                }} />
                <button
                  onClick={() => openChartModal({
                    chart_type: 'card',
                    data: cardCharts.flatMap(chart => chart.data),
                    description: 'Key Metrics'
                  }, 'Key Metrics')}
                  className={`absolute top-2 right-2 p-2 rounded-lg opacity-0 group-hover:opacity-100 transition-all duration-200 ${isDark ? 'bg-gray-800/80 hover:bg-gray-700 text-white' : 'bg-white/80 hover:bg-gray-100 text-gray-700'
                    } shadow-lg backdrop-blur-sm`}
                  title="Expand chart"
                >
                  <Maximize2 size={16} />
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {otherCharts.map((chartConfig: ChartConfig, index: number) => (
                <div key={index} className={`relative group rounded-lg p-3 border ${isDark ? 'border-gray-700 bg-gray-900/50' : 'border-gray-200 bg-white/50'}`}>
                  {(chartConfig.title || chartConfig.description) && (
                    <h4 className={`text-xs font-medium mb-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>
                      {chartConfig.title || chartConfig.description}
                    </h4>
                  )}
                  <DynamicChart chartConfig={chartConfig} />
                  <button
                    onClick={() => openChartModal(chartConfig, chartConfig.description || `Chart ${index + 1}`)}
                    className={`absolute top-2 right-2 p-2 rounded-lg opacity-0 group-hover:opacity-100 transition-all duration-200 ${isDark ? 'bg-gray-800/80 hover:bg-gray-700 text-white' : 'bg-white/80 hover:bg-gray-100 text-gray-700'
                      } shadow-lg backdrop-blur-sm`}
                    title="Expand chart"
                  >
                    <Maximize2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      );
    }

    if ("chart_type" in messageData && "data" in messageData) {
      const chartConfig = {
        chart_type: messageData.chart_type as any,
        data: messageData.data,
        description: messageData.summary,
      };

      return (
        <div className="mt-4 w-full">
          <DownloadButton />
          <div id={dashboardContainerId} className={`relative group ${isDark ? 'bg-gray-900/50 border-gray-700' : 'bg-white/50 border-gray-200'} rounded-lg p-4 border w-full`}>
            <DynamicChart chartConfig={chartConfig} />
            <button
              onClick={() => openChartModal(chartConfig, messageData.summary || 'Chart View')}
              className={`absolute top-2 right-2 p-2 rounded-lg opacity-0 group-hover:opacity-100 transition-all duration-200 ${isDark ? 'bg-gray-800/80 hover:bg-gray-700 text-white' : 'bg-white/80 hover:bg-gray-100 text-gray-700'
                } shadow-lg backdrop-blur-sm`}
              title="Expand chart"
            >
              <Maximize2 size={16} />
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="mt-4 w-full">
        <DownloadButton />
        <div id={dashboardContainerId} className={`relative group ${isDark ? 'bg-gray-900/50 border-gray-700' : 'bg-white/50 border-gray-200'} rounded-lg p-4 border w-full`}>
          <DynamicChart
            rawData={messageData?.data || []}
            chart_type={messageData?.chart_type as ChartConfig["chart_type"]}
          />
          <button
            onClick={() => openChartModal({
              chart_type: messageData?.chart_type as ChartConfig["chart_type"],
              data: messageData?.data || [],
            }, 'Chart View')}
            className={`absolute top-2 right-2 p-2 rounded-lg opacity-0 group-hover:opacity-100 transition-all duration-200 ${isDark ? 'bg-gray-800/80 hover:bg-gray-700 text-white' : 'bg-white/80 hover:bg-gray-100 text-gray-700'
              } shadow-lg backdrop-blur-sm`}
            title="Expand chart"
          >
            <Maximize2 size={16} />
          </button>
        </div>
      </div>
    );
  };

  const renderMessage = (message: ChatMessage, index: number) => {
    const isUser = message.type === "user";
    const isLatest = index === messages.length - 1;

    return (
      <div
        key={message.id}
        className={`flex w-full gap-3 mb-4 ${isUser ? "justify-end" : "justify-start"
          } animate-fade-in`}
      >
        {!isUser ? (
          <div className="flex items-start gap-3 w-full">
            <div className="flex-shrink-0 w-8 h-8 rounded-lg relative overflow-hidden shadow-lg flex items-center justify-center">
              <div
                className={`absolute inset-0 bg-gradient-to-t ${isDark ? 'from-[#00437A] via-[#1E5C99] to-[#FD8100]' : 'from-[#00437A] via-[#3C7CC0] to-[#FD8100]'} bg-[length:200%_200%] rounded-lg`}
                style={{ backgroundSize: '200% 200%', animation: 'gradientMove 5s ease infinite' }}
              ></div>
              <Bot size={16} className="text-white relative z-10" />
            </div>

            <div className="flex-1">
              {message.data && !message.data.error && !message.data.details?.error ? (
                renderChart(message.data, message.id)
              ) : (
                <div
                  className={`relative group rounded-lg px-4 py-3 shadow-lg max-w-lg backdrop-blur-sm border ${isUser
                    ? isDark
                      ? "bg-gray-600/80 text-white ml-auto border-gray-600/50"
                      : "ml-auto border-gray-400/50 bg-white/90"
                    : isDark
                      ? "bg-gray-800/80 border-gray-700/50 text-gray-100"
                      : "bg-white/90 border-gray-200/50 text-gray-800"
                    }`}
                  style={{ backgroundColor: !isDark && !isUser ? '' : undefined }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm leading-relaxed flex-1">{message.content}</p>
                    {!isUser && isLatest && ((message.suggested_questions && message.suggested_questions.length > 0) ||
                      (message.predefined_questions_by_db && message.predefined_questions_by_db.length > 0) ||
                      (message.suggested_questions_by_db && message.suggested_questions_by_db.length > 0)) && (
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
                      )}
                  </div>
                </div>
              )}
            </div>
            <style>{`@keyframes gradientMove {0% { background-position: 50% 100%; }50% { background-position: 50% 0%; }100% { background-position: 50% 100%; }}`}</style>
          </div>
        ) : (
          <div
            className={`rounded-lg px-4 py-3 shadow-lg max-w-lg backdrop-blur-sm border ${isUser
              ? isDark
                ? "bg-gray-600/80 text-white ml-auto border-gray-600/50"
                : "ml-auto border-gray-400/50 bg-white/90"
              : isDark
                ? "bg-gray-800/80 border-gray-700/50 text-gray-100"
                : "bg-white/90 border-gray-200/50 text-gray-800"
              }`}
            style={{ backgroundColor: !isDark && !isUser ? '' : undefined }}
          >
            <p className={`text-sm leading-relaxed ${isUser ? (isDark ? "text-white" : "text-gray-800") : isDark ? "text-gray-200" : "text-gray-800"}`}>
              {message.content}
            </p>
          </div>
        )}
        {isUser && (
          <div className="flex-shrink-0 w-8 h-8 rounded-lg relative overflow-hidden shadow-lg flex items-center justify-center">
            <div className={`absolute inset-0 bg-gradient-to-t ${isDark ? 'from-[#00437A] via-[#1E5C99] to-[#FD8100]' : 'from-[#00437A] via-[#3C7CC0] to-[#FD8100]'} bg-[length:200%_200%] rounded-lg`} style={{ backgroundSize: '200% 200%', animation: 'gradientMove 5s ease infinite' }}></div>
            <User size={16} className="text-white relative z-10" />
            <style>{`@keyframes gradientMove {0% { background-position: 50% 100%; }50% { background-position: 50% 0%; }100% { background-position: 50% 100%; }}`}</style></div>)}
      </div>);
  };

  const handlePlusClick = () => {
    setShowDatabasePopup(true);
  };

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
    navigate("/dynamic-dashboard");
  };

  const closeDatabasePopup = () => {
    setShowDatabasePopup(false);
  };

  const closeDatabaseModal = () => {
    setShowDatabaseModal(false);
  };

  const isDark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);

  return (
    <div className={`flex w-full transition-all duration-300  ${!hasSubmitted ? 'h-[calc(100vh-4rem)] overflow-hidden' : 'min-h-screen'} ${isDark ? 'bg-black' : 'bg-gray-50'}`}>
      <div className={`flex flex-col flex-1 min-w-0 py-4 px-4 sm:px-6 transition-all duration-300 ${!hasSubmitted ? 'h-[calc(100vh-4rem)] overflow-hidden' : ''}`}>
        <div className="flex-1 overflow-y-auto no-scrollbar">
          {!hasSubmitted ? (
            <div className="min-h-full flex flex-col justify-between px-4 sm:px-6">
              <div className="flex flex-col items-center text-center animate-fade-in">
                <div className="relative">
                  <Logo />
                </div>
                <h1
                  className={`text-3xl sm:text-4xl font-bold mb-4 p-1 bg-gradient-to-r ${isDark
                    ? "from-[#00437A] via-[#1E5C99] to-[#FD8100]"
                    : "from-[#00437A] via-[#3C7CC0] to-[#FD8100]"
                    } bg-clip-text text-transparent animate-gradient-text`}
                >
                  Dynamic Dashboard
                </h1>
                <p className={`max-w-2xl mx-auto text-sm sm:text-base mb-8 leading-relaxed ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                  Transform your raw data into interactive, real-time visualizations. Generate instant charts and deep-dive analytics through simple natural language.
                </p>
              </div>
              <div className="flex flex-col items-center w-full mt-4">
                <ChatInput
                  value={input}
                  onChange={setInput}
                  onSubmit={handleSubmit}
                  onMicClick={handleMicClick}
                  onPlusClick={handlePlusClick}
                  isLoading={isLoading}
                  isListening={listening}
                  isDark={isDark}
                  placeholder="Ask anything about your data..."
                  variant="centered"
                  showDatabasePopup={showDatabasePopup}
                  renderDatabasePopup={() => (
                    <div className={`absolute bottom-full mb-3 left-0 w-64 border rounded-xl shadow-2xl z-20 py-2 backdrop-blur-xl ${isDark ? "bg-gray-800 border-gray-700" : "bg-white border-gray-200"}`}>
                      <button onClick={handleDatabaseMenuClick} className={`flex items-center gap-3 w-full px-4 py-3 transition-colors text-left group ${isDark ? "hover:bg-gray-700" : "hover:bg-gray-100"}`}>
                        <Database
                          size={16}
                          className={`${isDark ? "text-blue-400" : "text-blue-600"} group-hover:scale-110 transition-transform`} />
                        <span className={`text-sm font-medium ${isDark ? "text-white" : "text-gray-900"}`}>
                          Select database
                        </span>
                      </button>
                      <div className="border-t border-gray-700 mt-2 pt-2">
                        <button
                          onClick={closeDatabasePopup}
                          className="flex items-center gap-3 w-full px-4 py-3 hover:bg-gray-700 transition-colors text-left opacity-50 cursor-not-allowed"
                          disabled
                        >
                          <MoreHorizontal size={18} className="text-gray-400" />
                          <span className="text-sm text-gray-400">More</span>
                          <ChevronRight
                            size={16}
                            className="ml-auto text-gray-400"
                          />
                        </button>
                      </div>
                    </div>
                  )}
                />

                <div className="w-full max-w-2xl sm:max-w-3xl mt-4">
                  <SuggestedQuestions
                    onQuestionSelect={(question) => {
                      setInput(question);
                      inputRef.current?.focus();
                      setTimeout(() => handleSubmit(question), 0);
                    }}
                    isDark={isDark}
                    isDashboard={true}
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="w-full py-2 min-h-screen">
              {messages.map((message, idx) => renderMessage(message, idx))}
              {isLoading && <ThinkingMessage isDark={isDark} />}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {hasSubmitted && (
          <div className={`sticky bottom-0 border-t px-6 py-6 backdrop-blur-xl ${isDark ? 'border-gray-700/50' : 'border-gray-200/50 bg-white/80'}`}>
            <ChatInput
              value={input}
              onChange={setInput}
              onSubmit={handleSubmit}
              onMicClick={handleMicClick}
              onPlusClick={handlePlusClick}
              isLoading={isLoading}
              isListening={listening}
              isDark={isDark}
              placeholder="Ask a follow-up question..."
              variant="bottom"
              showDatabasePopup={showDatabasePopup}
              renderDatabasePopup={() => (
                <div className="absolute bottom-full mb-3 left-0 w-64 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-2xl z-20 py-2 backdrop-blur-xl"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    onClick={handleDatabaseMenuClick}
                    className="flex items-center gap-3 w-full px-4 py-3 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors text-left group"
                  >
                    <Database size={18} className="text-blue-600 dark:text-blue-400 group-hover:scale-110 transition-transform" />
                    <span className="text-sm font-medium">Select database</span>
                  </button>
                  <div className="border-t border-gray-200 dark:border-gray-700 mt-2 pt-2">
                    <button
                      onClick={closeDatabasePopup}
                      className="flex items-center gap-3 w-full px-4 py-3 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors text-left opacity-50 cursor-not-allowed"
                      disabled
                    >
                      <MoreHorizontal size={18} />
                      <span className="text-sm">More</span>
                      <ChevronRight size={16} className="ml-auto" />
                    </button>
                  </div>
                </div>
              )}
            />
          </div>
        )}
        <DatabaseSelectionModal
          isOpen={showDatabaseModal}
          onClose={closeDatabaseModal}
          isDark={isDark}
          onSelect={handleDatabaseSelect}
        />
        {showSuggestModal && (
          <SuggestedQuestionsModal
            isOpen={showSuggestModal}
            onClose={() => setShowSuggestModal(false)}
            onSelect={(question) => {
              setInput(question);
              inputRef.current?.focus();
              handleSubmit(question);
            }}
            isDark={isDark}
            isDashboard={true}
          />
        )}
        <div className={`border-t backdrop-blur-sm px-2 py-1 ${isDark ? 'border-gray-700/50 bg-black' : 'border-gray-200/50 bg-white'}`}>
          <DatabaseSelector isDark={isDark} />
        </div>
        {selectedChartConfig && (
          <ChartModal
            isOpen={isChartModalOpen}
            onClose={() => setIsChartModalOpen(false)}
            chartConfig={selectedChartConfig}
            title={chartModalTitle}
          />
        )}
      </div>  {/* end flex-col inner wrapper */}

      {/* ── Right sidebar: suggested questions ── */}
      {/* {hasSubmitted && (
        <SuggestedQuestionsSidebar
          questions={dashboardQuestions}
          onQuestionClick={(question) => {
            setInput(question);
            inputRef.current?.focus();
            handleSubmit(question);
          }}
          isDashboard
          isLoading={isLoading}
        />
      )} */}
      <SuggestedQuestionsSidebar
        onQuestionClick={(question) => {
          setInput(question);
          handleSubmit(question);
        }}
        isDashboard
        isLoading={isLoading}
      // You can keep showing it always, or...
      // className={hasSubmitted ? "opacity-100" : "opacity-70"} // optional visual hint
      />
    </div>
  );
};

export default MainDynamicDashboard;