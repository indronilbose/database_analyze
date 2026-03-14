import { Badge } from "@/components/ui/badge";
import { useTheme } from "@/components/ui/themeProvider";
import { useToast } from "@/components/ui/use-toast";
import { axiosInstance, useAuth } from "@/contexts/AuthContext";
import FormattedMessage from "@/lib/chatFormatter";
import { cn } from "@/lib/utils";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowUp, Bot, FileSpreadsheet, FileText, Image as ImageIcon, Loader2, Plus, Presentation, Sparkles, Trash2, Upload, User } from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from 'react-router-dom';
import { v4 as uuidv4 } from "uuid";
import Logo from "./Logo";

interface ChatMessage {
    id: string;
    type: "user" | "assistant";
    content: any;
    timestamp: Date;
    files?: Array<{ filename: string; content_type: string }>;
}

const ThinkingMessage = ({ isDark }: { isDark: boolean }) => (
    <div className="flex gap-4 mb-8 justify-start items-start animate-fade-in px-4">
        <div className="flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center shadow-lg relative overflow-hidden ring-1 ring-blue-500/20">
            <div className={`absolute inset-0 bg-gradient-to-t ${isDark ? 'from-[#00437A] via-[#1E5C99] to-[#FD8100]' : 'from-[#00437A] via-[#3C7CC0] to-[#FD8100]'} bg-[length:200%_200%] animate-gradient-move`}></div>
            <Bot size={20} className="text-white relative z-10" />
        </div>
        <div className="max-w-4xl">
            <div className={`backdrop-blur-md shadow-xl rounded-2xl px-5 py-3 border ${isDark ? 'bg-gray-900/50 border-blue-500/10' : 'bg-white border-blue-100/50'}`}>
                <div className="flex items-center space-x-2">
                    <div className="w-2 h-2 rounded-full bg-blue-500/60 animate-bounce" style={{ animationDelay: '0s' }}></div>
                    <div className="w-2 h-2 rounded-full bg-blue-500/60 animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                    <div className="w-2 h-2 rounded-full bg-blue-500/60 animate-bounce" style={{ animationDelay: '0.4s' }}></div>
                </div>
            </div>
        </div>
    </div>
);

const MainCustomTalks = () => {
    const { user } = useAuth();
    const { toast } = useToast();
    const { theme } = useTheme();
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();

    const [input, setInput] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [hasSubmitted, setHasSubmitted] = useState(false);
    const [chatId, setChatId] = useState<string | null>(null);
    const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
    const [isUploading, setIsUploading] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const [connectedFiles, setConnectedFiles] = useState<Array<{ filename: string; content_type: string }>>([]);
    const [showAllFiles, setShowAllFiles] = useState(false);


    const fileInputRef = useRef<HTMLInputElement>(null);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const queryClient = useQueryClient();
    const urlChatId = searchParams.get('chatId');
    const isDark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);

    const [loadHistory, setLoadHistory] = useState(false);

    const chatMutation = useMutation({
        mutationFn: (payload: any) => {
            return axiosInstance.post(`${import.meta.env.VITE_API_AUTH_URL}/custom-talks/chat`, payload);
        },
        onSuccess: (response) => {
            queryClient.invalidateQueries({ queryKey: ["userchat"] });
            const data = response.data;
            if (data.status && data.answer?.summary) {
                if (data.files) {
                    setConnectedFiles(data.files);
                }
                setMessages(prev => [...prev, {
                    id: uuidv4(),
                    type: "assistant",
                    content: data.answer.summary,
                    timestamp: new Date()
                }]);
            } else {
                setMessages(prev => [...prev, {
                    id: uuidv4(),
                    type: "assistant",
                    content: "Server is Busy, Please try again",
                    timestamp: new Date()
                }]);
            }
        },
        onError: (err: any) => {
            console.error(err);
            setMessages(prev => [...prev, {
                id: uuidv4(),
                type: "assistant",
                content: "Server is Busy, Please try again",
                timestamp: new Date()
            }]);
            // toast({ title: "Error", description: "Failed to get response", variant: "destructive" });
        },
        onSettled: () => {
            setIsLoading(false);
        }
    });

    useEffect(() => {
        if (urlChatId) {
            if (urlChatId !== chatId) {
                setChatId(urlChatId);
                localStorage.setItem('chatId', urlChatId);
                setLoadHistory(true);
            }
        } else {
            localStorage.removeItem('chatId');
            setChatId(null);
            setMessages([]);
            setHasSubmitted(false);
            setConnectedFiles([]);
            setLoadHistory(false);
        }
    }, [urlChatId, chatId]);

    useEffect(() => {
        if (chatId && loadHistory) {
            fetchChatHistory(chatId);
            setLoadHistory(false);
        }
    }, [chatId, loadHistory]);

    useEffect(() => {
        if (messagesEndRef.current) {
            messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
        }
    }, [messages, isLoading]);

    const fetchChatHistory = async (id: string) => {
        if (!id || !user?.id) return;

        setIsLoading(true);
        try {
            const { data } = await axiosInstance.post(`${import.meta.env.VITE_API_AUTH_URL}/chatHistory`, {
                user_id: user.id,
                chat_id: id
            });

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
                    historyMessages.push({
                        id: uuidv4(),
                        type: "assistant",
                        content: answer.summary || answer.error || answer || "Response not available.",
                        timestamp: new Date(item.timestamp),
                    });
                });

                setConnectedFiles(data.files || []);
                setMessages(historyMessages);
                setHasSubmitted(true);
            }
        } catch (e: any) {
            // Only log if it's a real error, not just "not found" which is common for new chats
            if (e.response?.status !== 404) {
                console.error("History fetch error:", e);
                // toast({ title: "Error", description: "Failed to load chat history", variant: "destructive" });
            }
        } finally {
            setIsLoading(false);
        }
    };

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) {
            const files = Array.from(e.target.files);
            addFiles(files);
        }
    };

    const addFiles = (files: File[]) => {
        const validExtensions = ['.pdf', '.xlsx', '.xls', '.pptx', '.ppt', '.ppsx', '.png', '.jpg', '.jpeg'];
        const filteredFiles = files.filter(file => {
            const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
            return validExtensions.includes(ext);
        });

        if (filteredFiles.length < files.length) {
            toast({
                title: "Invalid files",
                description: "Only PDF, Excel, PowerPoint, and Image files are supported.",
                variant: "destructive"
            });
        }

        setSelectedFiles(prev => [...prev, ...filteredFiles]);
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(true);
    };

    const handleDragLeave = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);

        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            const files = Array.from(e.dataTransfer.files);
            addFiles(files);
        }
    };

    const removeFile = (index: number) => {
        setSelectedFiles(prev => prev.filter((_, i) => i !== index));
    };

    const onUpload = async () => {
        if (selectedFiles.length === 0) return;

        setIsUploading(true);
        const currentChatId = chatId || uuidv4();
        if (!chatId) {
            setChatId(currentChatId);
            navigate(`?chatId=${currentChatId}`, { replace: true });
        }

        const formData = new FormData();
        formData.append('user_id', user.id);
        formData.append('chat_id', currentChatId);
        selectedFiles.forEach((file, i) => {
            formData.append(`file_${i}`, file);
        });

        try {
            const { data } = await axiosInstance.post(`${import.meta.env.VITE_API_AUTH_URL}/custom-talks/upload`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });

            if (data.status) {
                queryClient.invalidateQueries({ queryKey: ["userchat"] });
                toast({ title: "Success", description: "Files uploaded and analyzed." });
                setHasSubmitted(true);
                if (data.files) {
                    setConnectedFiles(data.files);
                }
                // Add a system-like message about upload
                setMessages(prev => [...prev, {
                    id: uuidv4(),
                    type: "assistant",
                    content: `I've analyzed the following files: ${selectedFiles.map(f => f.name).join(', ')}. How can I help you with them?`,
                    timestamp: new Date()
                }]);
                setSelectedFiles([]);
            }
        } catch (err) {
            toast({ title: "Upload Failed", variant: "destructive" });
        } finally {
            setIsUploading(false);
        }
    };

    const removeConnectedFile = (filename: string) => {
        setConnectedFiles(prev => {
            const updated = prev.filter(f => f.filename !== filename);
            if (updated.length === 0) {
                // If no files left, reset the chat state similar to disconnect
                navigate('/custom-talks');
                setHasSubmitted(false);
                setMessages([]);
                setChatId(null);
                localStorage.removeItem("chatId");
            }
            return updated;
        });
    };

    const handleDisconnect = () => {
        navigate('/custom-talks');
        setHasSubmitted(false);
        setConnectedFiles([]);
        setMessages([]);
        setChatId(null);
        localStorage.removeItem("chatId");
    };

    const handleSubmit = async () => {
        if (!input.trim() || !chatId) return;

        const userMsg: ChatMessage = {
            id: uuidv4(),
            type: "user",
            content: input,
            timestamp: new Date()
        };

        setMessages(prev => [...prev, userMsg]);
        const question = input;
        setInput("");
        setIsLoading(true);

        chatMutation.mutate({
            chat_id: chatId,
            question: question
        });
    };

    return (
        <div className={`flex flex-col w-full transition-all duration-300 h-[calc(100vh-4rem)] overflow-hidden ${isDark ? 'bg-black' : 'bg-gray-50'}`}>
            <div className={cn(
                "flex-1 scroll-smooth",
                hasSubmitted ? "overflow-y-auto custom-scrollbar" : "overflow-y-hidden no-scrollbar"
            )}>
                {!hasSubmitted && messages.length === 0 ? (
                    <div className="h-full flex flex-col justify-start sm:justify-center items-center text-center animate-fade-in space-y-4 sm:space-y-6 px-4 py-4 sm:py-8 overflow-hidden">
                        <div className="space-y-2 sm:space-y-3 flex-shrink-0">
                            <Logo />
                            <h1 className={`text-3xl font-bold bg-gradient-to-r ${isDark ? 'from-blue-400 to-orange-400' : 'from-blue-600 to-orange-600'} bg-clip-text text-transparent`}>
                                Custom Talks
                            </h1>
                            <p className={`max-w-sm mx-auto text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                                Upload PDFs, Excel sheets, or Images and get the insights.
                            </p>
                        </div>

                        <div
                            className={`w-full max-w-lg h-[min(400px,calc(100vh-22rem))] p-4 sm:p-6 rounded-2xl border-2 border-dashed transition-all duration-500 flex flex-col ${isDragging
                                ? 'border-blue-500 bg-blue-500/10 scale-[1.01] shadow-2xl shadow-blue-500/10'
                                : isDark ? 'border-gray-800 bg-gray-900/50 hover:border-blue-500/30' : 'border-gray-200 bg-white hover:border-blue-500/30'
                                }`}
                            onDragOver={handleDragOver}
                            onDragLeave={handleDragLeave}
                            onDrop={handleDrop}
                        >
                            <input type="file" ref={fileInputRef} onChange={handleFileSelect} multiple className="hidden" accept=".pdf,.xlsx,.xls,.pptx,.ppt,.ppsx,.png,.jpg,.jpeg" />

                            {selectedFiles.length === 0 ? (
                                <div className="flex-1 flex flex-col items-center justify-center space-y-4 cursor-pointer group" onClick={() => fileInputRef.current?.click()}>
                                    <div className="p-5 rounded-2xl bg-gradient-to-br from-blue-500/5 to-orange-500/5 text-blue-500 group-hover:scale-105 transition-transform duration-300 border border-blue-500/10">
                                        <Upload size={40} className="opacity-80" />
                                    </div>
                                    <div className="space-y-1">
                                        <p className="text-lg font-semibold bg-gradient-to-r from-blue-400 to-orange-400 bg-clip-text text-transparent">Drag & Drop Files</p>
                                        <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>or click to browse files</p>
                                    </div>
                                    <div className={`flex flex-wrap justify-center gap-2 px-2 text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                        <div className="flex items-center space-x-1 border border-current rounded-md px-1.5 py-0.5"><FileText size={12} /> <span>PDF</span></div>
                                        <div className="flex items-center space-x-1 border border-current rounded-md px-1.5 py-0.5"><FileSpreadsheet size={12} /> <span>Excel</span></div>
                                        <div className="flex items-center space-x-1 border border-current rounded-md px-1.5 py-0.5"><Presentation size={12} /> <span>PPT</span></div>
                                        <div className="flex items-center space-x-1 border border-current rounded-md px-1.5 py-0.5"><ImageIcon size={12} /> <span>Images</span></div>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex flex-col h-full overflow-hidden">
                                    <div className="flex items-center justify-between mb-1">
                                        <h3 className={`text-sm font-semibold ${isDark ? 'text-gray-200' : 'text-gray-700'}`}>
                                            Selected Files ({selectedFiles.length})
                                        </h3>
                                        <button onClick={() => setSelectedFiles([])} className="text-[10px] text-red-500 hover:underline">Clear all</button>
                                    </div>

                                    <div className="flex-1 overflow-y-auto pr-1 custom-scrollbar scrollable-content">
                                        <div className={`grid gap-2 w-full ${selectedFiles.length === 1 ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
                                            {selectedFiles.map((file, i) => (
                                                <div
                                                    key={i}
                                                    className={`group relative flex items-center p-3 rounded-xl border transition-all duration-300 ${isDark ? 'bg-gray-800/40 border-gray-700 hover:border-blue-500/40' : 'bg-gray-50 border-gray-100 hover:border-blue-500/40'} ${selectedFiles.length === 3 && i === 0 ? 'sm:col-span-2' : ''}`}
                                                >
                                                    <div className="flex items-center space-x-3 flex-1 min-w-0">
                                                        <div className={`p-1.5 rounded-lg ${isDark ? 'bg-gray-900' : 'bg-white'} shadow-sm`}>
                                                            {file.name.toLowerCase().endsWith('.pdf') ? <FileText className="text-red-500" size={20} /> :
                                                                file.name.toLowerCase().endsWith('.xlsx') || file.name.toLowerCase().endsWith('.xls') ? <FileSpreadsheet className="text-green-500" size={20} /> :
                                                                    file.name.toLowerCase().endsWith('.pptx') || file.name.toLowerCase().endsWith('.ppt') || file.name.toLowerCase().endsWith('.ppsx') ? <Presentation className="text-orange-500" size={20} /> :
                                                                        <ImageIcon className="text-blue-500" size={20} />}
                                                        </div>
                                                        <div className="flex flex-col min-w-0">
                                                            <span className="text-xs font-medium truncate pr-6">{file.name}</span>
                                                            <span className={`text-[9px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                                {(file.size / 1024).toFixed(1)} KB
                                                            </span>
                                                        </div>
                                                    </div>

                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="flex flex-col sm:flex-row gap-2 pt-4 border-t border-gray-100 dark:border-gray-800">
                                        <button
                                            onClick={() => fileInputRef.current?.click()}
                                            className={`flex-1 flex items-center justify-center space-x-2 py-2 text-xs font-semibold rounded-xl border transition-all duration-300 ${isDark ? 'border-gray-700 text-gray-400 hover:bg-gray-800' : 'border-gray-100 text-gray-500 hover:bg-gray-50'}`}
                                        >
                                            <Plus size={14} />
                                            <span>Add More</span>
                                        </button>
                                        <button
                                            onClick={onUpload}
                                            disabled={isUploading}
                                            className="flex-[1.5] py-2 text-xs font-semibold rounded-xl bg-gradient-to-r from-blue-600 to-orange-500 text-white hover:opacity-90 active:scale-95 transition-all flex items-center justify-center space-x-2"
                                        >
                                            {isUploading ? (
                                                <Loader2 className="animate-spin" size={14} />
                                            ) : (
                                                <>
                                                    <Sparkles size={14} />
                                                    <span>Analyze {selectedFiles.length} {selectedFiles.length === 1 ? 'File' : 'Files'}</span>
                                                </>
                                            )}
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                ) : (
                    <div className="max-w-4xl mx-auto space-y-10 pt-10 pb-10 px-4">
                        {messages.map((msg) => (
                            <div key={msg.id} className={`flex w-full gap-4 ${msg.type === 'user' ? 'justify-end' : 'justify-start'} animate-fade-in group`}>
                                {msg.type === 'assistant' && (
                                    <div className="flex-shrink-0 w-10 h-10 rounded-xl relative overflow-hidden shadow-xl flex items-center justify-center mt-1 ring-1 ring-blue-500/20">
                                        <div className={`absolute inset-0 bg-gradient-to-t ${isDark ? 'from-[#00437A] via-[#1E5C99] to-[#FD8100]' : 'from-[#00437A] via-[#3C7CC0] to-[#FD8100]'} bg-[length:200%_200%] animate-gradient-move`}></div>
                                        <Bot size={20} className="text-white relative z-10" />
                                    </div>
                                )}
                                <div className={`relative rounded-2xl px-6 py-4 shadow-xl border transition-all duration-300 ${msg.type === 'user'
                                    ? (isDark ? 'bg-gray-800 border-gray-700 text-white shadow-black/20' : 'bg-white border-gray-200 text-gray-800 shadow-gray-200/50')
                                    : (isDark ? 'bg-gray-900/40 border-blue-500/10 text-gray-200 shadow-black/40' : 'bg-white border-blue-100/50 text-gray-800 shadow-blue-50/50')
                                    } max-w-[88%] sm:max-w-[80%] hover:scale-[1.005] cursor-default`}>

                                    {msg.type === 'assistant' ? (
                                        <FormattedMessage content={msg.content || ''} isDark={isDark} />
                                    ) : (
                                        <p className="text-sm sm:text-base leading-relaxed whitespace-pre-wrap">{msg.content || ''}</p>
                                    )}

                                    <div className={`absolute bottom-[-20px] ${msg.type === 'user' ? 'right-2' : 'left-2'} opacity-0 group-hover:opacity-100 transition-opacity duration-300`}>
                                        <span className={`text-[10px] font-medium tracking-wider uppercase ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>
                                            {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        </span>
                                    </div>
                                </div>
                                {msg.type === 'user' && (
                                    <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center shadow-xl mt-1 ring-1 ring-orange-500/20">
                                        <User size={20} className="text-white" />
                                    </div>
                                )}
                            </div>
                        ))}
                        {isLoading && <ThinkingMessage isDark={isDark} />}
                        <div ref={messagesEndRef} />
                    </div>
                )}
            </div>

            <div className="shrink-0 left-0 right-0 z-20 pointer-events-none mt-1">
                <div className={`pt-0 px-4 sm:px-6 pointer-events-auto bg-gradient-to-t ${isDark ? 'from-black via-black/95' : 'from-gray-50 via-gray-50/95'} to-transparent pb-1`}>
                    <div className={`max-w-4xl mx-auto w-full p-2 flex items-center rounded-2xl border transition-all duration-300 ${isDark ? 'bg-gray-900/80 border-gray-800' : 'bg-white/80 border-gray-200'} backdrop-blur-xl shadow-2xl ring-1 ${isDark ? 'ring-white/5' : 'ring-black/5'}`}>
                        <button
                            onClick={handleDisconnect}
                            className={`p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 transition-colors tooltip`}
                            title="New Chat"
                        >
                            <Plus size={18} />
                        </button>
                        <input
                            className="flex-1 bg-transparent border-none outline-none px-4 py-1.5 text-sm sm:text-base placeholder:text-gray-400"
                            placeholder="Ask a question about your files..."
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && !isLoading && handleSubmit()}
                            disabled={isLoading || !hasSubmitted}
                        />
                        <button
                            onClick={handleSubmit}
                            disabled={!input.trim() || isLoading || !hasSubmitted}
                            className={`p-2 rounded-xl bg-gradient-to-r from-blue-600 to-orange-500 text-white shadow-lg shadow-orange-500/10 hover:opacity-90 transition-all ${(!input.trim() || isLoading) && 'opacity-50 grayscale'}`}
                        >
                            {isLoading ? <Loader2 className="animate-spin" size={18} /> : <ArrowUp size={18} />}
                        </button>
                    </div>
                </div>

                <div className={`border-t backdrop-blur-sm p-2 shrink-0 pointer-events-auto ${isDark ? 'border-gray-800 bg-black/80 text-gray-400' : 'border-gray-200 bg-white/80 text-gray-500'}`}>
                    <div className="w-full flex items-center justify-between gap-4 py-0 overflow-hidden select-none">
                        {connectedFiles.length > 0 ? (
                            <div className="flex items-center gap-2 flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-shrink-0 px-2 py-0.5 rounded-md bg-black/5 dark:bg-white/5 border border-black/5 dark:border-white/5">
                                    <div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse-glow shadow-[0_0_8px_rgba(34,197,94,0.6)]"></div>
                                    <Sparkles className={cn("w-3.5 h-3.5", isDark ? "text-blue-400" : "text-blue-600")} />
                                    <span className={cn("font-semibold text-[12px] tracking-tight whitespace-nowrap hidden sm:inline", isDark ? "text-white/80" : "text-gray-700")}>
                                        Connected Files:
                                    </span>
                                </div>
                                <div className="flex-1 min-w-0 relative">
                                    <div className="flex flex-wrap items-center gap-2 py-0.5">
                                        {(showAllFiles ? connectedFiles : connectedFiles.slice(0, 4)).map((file, idx) => (
                                            <Badge
                                                key={idx}
                                                variant="outline"
                                                className={cn(
                                                    "px-3 py-0.5 h-6 rounded-full text-[11px] font-semibold border transition-all duration-200 group relative flex-shrink-0",
                                                    "bg-blue-50 text-blue-700 border-blue-200 hover:border-blue-400 hover:bg-blue-100 dark:bg-blue-900/20 dark:text-blue-300 dark:border-blue-800/50 dark:hover:border-blue-600"
                                                )}
                                            >
                                                <span className="truncate max-w-[120px] sm:max-w-[200px] tracking-tight pointer-events-none text-[10px] uppercase">
                                                    {file.filename}
                                                </span>

                                            </Badge>
                                        ))}
                                        {connectedFiles.length > 4 && (
                                            <button
                                                onClick={() => setShowAllFiles(!showAllFiles)}
                                                className={cn(
                                                    "px-3 py-0.5 h-6 rounded-full text-[10px] font-bold border transition-all duration-200 uppercase",
                                                    isDark
                                                        ? "bg-gray-800 text-gray-300 border-gray-700 hover:bg-gray-700 hover:text-white"
                                                        : "bg-gray-100 text-gray-600 border-gray-200 hover:bg-gray-200 hover:text-gray-900"
                                                )}
                                            >
                                                {showAllFiles ? "Show Less" : `+${connectedFiles.length - 4} More`}
                                            </button>
                                        )}

                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className={cn(
                                "flex items-center gap-2.5 py-1",
                                isDark ? "text-gray-500" : "text-gray-400"
                            )}>
                                <div className="w-1.5 h-1.5 bg-gray-400/50 rounded-full"></div>
                                <FileText className="w-4 h-4 opacity-70" />
                                <span className="font-medium text-[13px] tracking-tight">No active files</span>
                            </div>
                        )}

                        {connectedFiles.length > 0 && (
                            <button
                                onClick={handleDisconnect}
                                className="flex-shrink-0 flex items-center gap-1.5 text-[10px] uppercase font-bold text-red-500/70 hover:text-red-600 transition-all py-1 px-2.5 rounded-md hover:bg-red-50 dark:hover:bg-red-900/10 group active:scale-95 whitespace-nowrap border border-transparent hover:border-red-200 dark:hover:border-red-800/30"
                            >
                                <Trash2 size={12} className="group-hover:rotate-12 transition-transform" />
                                <span className="hidden sm:inline">Disconnect</span>
                                <span className="sm:hidden">Clear</span>
                            </button>
                        )}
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
        .animate-fade-in {
            animation: fadeIn 0.3s ease-out forwards;
        }
        @keyframes fadeIn {
            from { opacity: 0; transform: translateY(10px); }
            to { opacity: 1; transform: translateY(0); }
        }
        .custom-scrollbar::-webkit-scrollbar {
            width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
            background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
            background: ${isDark ? '#333' : '#ddd'};
            border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
            background: ${isDark ? '#444' : '#ccc'};
        }
        @keyframes pulse-glow {
            0% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(34, 197, 94, 0.7); }
            70% { transform: scale(1); box-shadow: 0 0 8px 6px rgba(34, 197, 94, 0); }
            100% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(34, 197, 94, 0); }
        }
        .animate-pulse-glow {
            animation: pulse-glow 2s infinite;
        }
        .no-scrollbar::-webkit-scrollbar {
            display: none;
        }
        .no-scrollbar {
            -ms-overflow-style: none;
            scrollbar-width: none;
        }
      `}</style>
        </div>
    );
};

export default MainCustomTalks;
