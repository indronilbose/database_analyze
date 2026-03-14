import { FileText } from 'lucide-react';
import React from 'react';

interface FormattedMessageProps {
    content: any;
    isDark: boolean;
}

const FormattedMessage: React.FC<FormattedMessageProps> = ({ content, isDark }) => {
    if (!content || content === null || content === undefined) return null;
    const parseContent = (text: any): string => {
        if (!text || text === null || text === undefined) return "";

        if (Array.isArray(text)) {
            return text.map((s: any) => `[FILE_HEADER]:${s.filename}\n${s.summary}`).join('\n\n');
        }

        if (typeof text !== 'string') {
            try {
                return JSON.stringify(text);
            } catch {
                return "";
            }
        }

        const trimmed = text.trim();

        try {
            if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
                const parsed = JSON.parse(trimmed);
                if (Array.isArray(parsed)) {
                    return parsed.map((s: any) => `[FILE_HEADER]:${s.filename}\n${s.summary}`).join('\n\n');
                }
            }

            if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
                const parsed = JSON.parse(trimmed);
                if (parsed.answer?.summary) {
                    return parseContent(parsed.answer.summary);
                }
                if (Array.isArray(parsed.summary)) {
                    return parsed.summary.map((s: any) => `[FILE_HEADER]:${s.filename}\n${s.summary}`).join('\n\n');
                }
                if (parsed.summary) return parseContent(parsed.summary);
            }

            const codeBlockMatch = text.match(/```(?:json)?\n([\s\S]*?)\n```/);
            if (codeBlockMatch) {
                const innerContent = codeBlockMatch[1].trim();
                if ((innerContent.startsWith('{') && innerContent.endsWith('}')) ||
                    (innerContent.startsWith('[') && innerContent.endsWith(']'))) {
                    try {
                        const innerParsed = JSON.parse(innerContent);
                        if (Array.isArray(innerParsed)) {
                            return innerParsed.map((s: any) => `[FILE_HEADER]:${s.filename}\n${s.summary}`).join('\n\n');
                        }
                        if (innerParsed.answer?.summary) return parseContent(innerParsed.answer.summary);
                        if (innerParsed.summary) return parseContent(innerParsed.summary);
                        return innerContent;
                    } catch {
                        return innerContent;
                    }
                }
                return innerContent;
            }

            return text;
        } catch (e) {
            return text;
        }
    };

    const rawText = parseContent(content);

    const renderText = (text: string) => {
        const lines = text.split('\n');
        return lines.map((line, index) => {
            const trimmedLine = line.trim();
            const depth = line.search(/\S/);
            const indentClass = depth > 0 ? `ml-${Math.min(depth * 3, 12)}` : 'ml-0';

            if (trimmedLine.startsWith('[FILE_HEADER]:')) {
                const filename = trimmedLine.replace('[FILE_HEADER]:', '');
                return (
                    <div key={index} className={`flex items-center gap-2 p-2 mb-3 rounded-lg border transition-all duration-300 ${isDark
                        ? 'bg-blue-500/5 border-blue-500/20 text-blue-100'
                        : 'bg-blue-50 border-blue-100 text-blue-900 shadow-sm'
                        }`}>
                        <div className={`p-1.5 rounded-md ${isDark ? 'bg-blue-500/20' : 'bg-blue-100'}`}>
                            <FileText size={14} className={isDark ? 'text-blue-400' : 'text-blue-600'} />
                        </div>
                        <span className="font-bold tracking-tight text-xs sm:text-sm truncate">{filename}</span>
                    </div>
                );
            }

            if (trimmedLine.startsWith('- **') && (trimmedLine.endsWith('**') || trimmedLine.endsWith(':**') || trimmedLine.endsWith(':'))) {
                return (
                    <div key={index} className={`mt-3 mb-1.5 font-bold ${isDark ? 'text-blue-400' : 'text-blue-700'} text-xs sm:text-sm ${indentClass}`}>
                        {formatInlines(trimmedLine.replace(/^[*-]\s/, ''))}
                    </div>
                );
            }

            if (trimmedLine.startsWith('### ')) {
                return (
                    <h3 key={index} className={`text-sm font-bold mt-3 mb-1 ${isDark ? 'text-white' : 'text-gray-900'} ${indentClass}`}>
                        {formatInlines(trimmedLine.replace('### ', ''))}
                    </h3>
                );
            }
            if (trimmedLine.startsWith('## ')) {
                return (
                    <h2 key={index} className={`text-base font-bold mt-4 mb-2 ${isDark ? 'text-white' : 'text-gray-900'} ${indentClass}`}>
                        {formatInlines(trimmedLine.replace('## ', ''))}
                    </h2>
                );
            }
            if (trimmedLine.startsWith('# ')) {
                return (
                    <h1 key={index} className={`text-lg font-bold mt-5 mb-2.5 ${isDark ? 'text-white' : 'text-gray-900'} ${indentClass}`}>
                        {formatInlines(trimmedLine.replace('# ', ''))}
                    </h1>
                );
            }

            if (trimmedLine.startsWith('* ') || trimmedLine.startsWith('- ') || trimmedLine.match(/^\d+\.\s/)) {
                const listContent = trimmedLine.replace(/^[*+-]\s|^\d+\.\s/, '');
                return (
                    <div key={index} className={`flex gap-2 mb-1 group ${indentClass} ml-3 sm:ml-4`}>
                        <span className={`flex-shrink-0 mt-2 w-1 h-1 rounded-sm rotate-45 transition-colors ${isDark ? 'bg-blue-500 group-hover:bg-orange-400' : 'bg-blue-600 group-hover:bg-orange-500'}`}></span>
                        <span className={`text-[11px] sm:text-xs leading-relaxed ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                            {formatInlines(listContent)}
                        </span>
                    </div>
                );
            }

            if (trimmedLine === '') return <div key={index} className="h-1.5" />;

            return (
                <p key={index} className={`mb-2 leading-relaxed text-[11px] sm:text-xs ${isDark ? 'text-gray-300' : 'text-gray-700'} ${indentClass}`}>
                    {formatInlines(trimmedLine)}
                </p>
            );
        });
    };

    const formatInlines = (text: string) => {
        if (!text || typeof text !== 'string') return text || '';
        const parts = text.split(/(\*\*.*?\*\*|\*.*?\*)/g);
        return parts.map((part, i) => {
            if (part.startsWith('**') && part.endsWith('**')) {
                return <strong key={i} className={`font-bold ${isDark ? 'text-blue-400' : 'text-blue-700'}`}>{part.slice(2, -2)}</strong>;
            }
            if (part.startsWith('*') && part.endsWith('*')) {
                return <em key={i} className="italic opacity-80">{part.slice(1, -1)}</em>;
            }
            return part;
        });
    };

    return <div className="w-full animate-fade-in py-1">{renderText(rawText)}</div>;
};

export default FormattedMessage;
