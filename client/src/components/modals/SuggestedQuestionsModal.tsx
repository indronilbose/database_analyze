import React, { useState, useEffect } from "react";
import { X, Lightbulb } from "lucide-react";
import { dashboardQuestions, analyticalQuestions, questionToCategory } from '../../lib/questionsData';

interface SuggestedQuestionsModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSelect: (question: string) => void;
    isDark: boolean;
    isDashboard?: boolean;
}

export const SuggestedQuestionsModal: React.FC<SuggestedQuestionsModalProps> = ({ isOpen, onClose, onSelect, isDark, isDashboard = false, }) => {
    const uniqueCategories: string[] = [];
    const seenCategories = new Set<string>();
    const allPossibleQuestions = [...dashboardQuestions, ...analyticalQuestions];
    const questionsForCategories = isDashboard ? allPossibleQuestions : analyticalQuestions;
    questionsForCategories.forEach((q) => {
        const category = questionToCategory[q];
        if (category && !seenCategories.has(category)) {
            seenCategories.add(category);
            uniqueCategories.push(category);
        }
    });
    const [activeCategory, setActiveCategory] = useState(uniqueCategories[0] || '');
    useEffect(() => {
        if (isOpen) {
            setActiveCategory(uniqueCategories[0] || '');
        }
    }, [isOpen]);

    if (!isOpen) return null;
    const categoryQuestions = allPossibleQuestions.filter((q) => questionToCategory[q] === activeCategory);

    return (
        <>
            <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm" onClick={onClose} />
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                <div className={`relative w-full max-w-lg rounded-2xl shadow-2xl border p-6 overflow-hidden
                    ${isDark ? "bg-gray-900/95 border-gray-700/50 text-gray-100" : "bg-white/95 border-gray-200/50 text-gray-900"}
                    backdrop-blur-xl`}
                >
                    <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                            <Lightbulb className="w-5 h-5 text-yellow-500" />
                            <h3 className="text-lg font-semibold">Suggested Questions</h3>
                        </div>
                        <button
                            onClick={onClose}
                            className={`p-2 rounded-lg transition-colors ${isDark ? "hover:bg-gray-800" : "hover:bg-gray-100"}`}
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>
                    <div className="flex justify-around items-center mb-4 border-b border-gray-300 dark:border-gray-600 -mx-6 px-6">
                        {uniqueCategories.map((cat) => (
                            <button
                                key={cat}
                                onClick={() => setActiveCategory(cat)}
                                className={`group relative px-4 py-2 text-sm font-medium transition-all duration-300 ${activeCategory === cat
                                    ? isDark ? 'text-white' : 'text-gray-900'
                                    : isDark ? 'text-gray-400 hover:text-gray-200' : 'text-gray-600 hover:text-gray-900'
                                    }`}
                            >
                                {cat}
                                <span
                                    className={`absolute bottom-0 left-0 right-0 h-0.5 bg-[#FD8100] transition-all duration-300 ${activeCategory === cat ? 'opacity-100 scale-x-100' : 'opacity-0 scale-x-0'
                                        }`}
                                />
                                <span
                                    className={`absolute bottom-0 left-0 right-0 h-0.5 bg-[#FD8100] transition-all duration-300 opacity-0 scale-x-0 ${activeCategory !== cat ? 'group-hover:opacity-60 group-hover:scale-x-100' : ''
                                        }`}
                                />
                            </button>
                        ))}
                    </div>

                    <div className="max-h-96 overflow-y-auto space-y-2 pr-2 scrollable-content">
                        {categoryQuestions.map((q, idx) => (
                            <button
                                key={idx}
                                onClick={() => {
                                    onSelect(q);
                                    onClose();
                                }}
                                className={`w-full text-left p-3 rounded-lg transition-all
                                    ${isDark
                                        ? "hover:bg-gray-800/70 border border-gray-700/30"
                                        : "hover:bg-gray-100/70 border border-gray-500/30"
                                    }`}
                            >
                                <p className="text-sm leading-relaxed">{q}</p>
                            </button>
                        ))}
                    </div>
                </div>
            </div>
        </>
    );
};