
import React, { useRef, useEffect } from 'react';
import { Bot, User } from "lucide-react";
import { cn } from "@/lib/utils";

interface Message {
  id: string;
  text: string;
  isUser: boolean;
  timestamp: Date;
}

interface ChatMessagesProps {
  messages: Message[];
  isLoading: boolean;
}

const ChatMessages = ({ messages, isLoading }: ChatMessagesProps) => {
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-4">
      {messages.map((message) => (
        <div
          key={message.id}
          className={cn(
            "flex gap-2 animate-fade-in",
            message.isUser ? "justify-end" : "justify-start"
          )}
        >
          <div
            className={cn(
              "max-w-[80%] rounded-lg px-3 py-2 text-sm",
              message.isUser
                ? "bg-blue-600 text-white"
                : "bg-gray-100 text-gray-800"
            )}
          >
            <div className="flex items-start gap-2">
              {!message.isUser && <Bot className="w-4 h-4 mt-0.5 flex-shrink-0" />}
              <span className="whitespace-pre-wrap">{message.text}</span>
              {message.isUser && <User className="w-4 h-4 mt-0.5 flex-shrink-0" />}
            </div>
          </div>
        </div>
      ))}
      {isLoading && (
        <div className="flex justify-start animate-fade-in">
          <div className="bg-gray-100 rounded-lg px-3 py-2 text-sm">
            <div className="flex items-center gap-2">
              <Bot className="w-4 h-4" />
              <div className="flex space-x-1">
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
              </div>
            </div>
          </div>
        </div>
      )}
      <div ref={messagesEndRef} />
    </div>
  );
};

export default ChatMessages;
