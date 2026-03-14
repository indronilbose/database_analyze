import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { dashboardQuestions, analyticalQuestions, questionToCategory, icons, colors } from '../lib/questionsData';

interface SuggestedQuestionsProps {
    onQuestionSelect: (question: string) => void;
    isDark: boolean;
    inputRef?: React.RefObject<HTMLInputElement>;
    isDashboard?: boolean;
    useTabs?: boolean;
}

const SuggestedQuestions: React.FC<SuggestedQuestionsProps> = ({ onQuestionSelect, isDark, inputRef, isDashboard = false, useTabs = true }) => {
    const [showAll, setShowAll] = useState(false);
    const allPossibleQuestions = [...dashboardQuestions, ...analyticalQuestions];
    const questionsToShow = isDashboard ? [...dashboardQuestions, ...analyticalQuestions] : analyticalQuestions;
    const initialCount = isDashboard ? 5 : 6;
    const uniqueCategories: string[] = [];
    const seenCategories = new Set<string>();
    const questionsForCategories = isDashboard ? allPossibleQuestions : analyticalQuestions;

    questionsForCategories.forEach((q) => {
        const category = questionToCategory[q];
        if (category && !seenCategories.has(category)) {
            seenCategories.add(category);
            uniqueCategories.push(category);
        }
    });

    const [activeCategory, setActiveCategory] = useState(uniqueCategories[0] || '');

    return (
        <div className={`w-full max-w-2xl sm:max-w-3xl mx-auto ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>
            {isDashboard && !useTabs && (
                <>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                        {dashboardQuestions.map((q, idx) => {
                            const Icon = icons[idx % icons.length];
                            const color = colors[idx % colors.length];
                            return (
                                <button
                                    key={idx}
                                    onClick={() => {
                                        onQuestionSelect(q);
                                        inputRef?.current?.focus();
                                    }}
                                    className={`group relative p-2 rounded-lg border transition-all duration-200 text-left hover:shadow-md hover:scale-[1.02] ${isDark
                                        ? 'border-gray-600 bg-gray-700/30 hover:bg-gray-600/40'
                                        : 'border-gray-300 bg-gray-50 hover:bg-gray-100'
                                        }`}
                                >
                                    <div className="absolute top-2 left-2">
                                        <Icon size={15} className={color} />
                                    </div>
                                    <p className="pl-7 text-sm font-medium">{q}</p>
                                </button>
                            );
                        })}
                    </div>
                    <hr className={`m-2 border-t ${isDark ? 'border-gray-600' : 'border-gray-300'}`} />
                </>
            )}
            {useTabs ? (
                <>
                    <div className="flex justify-around items-center mb-2 border-b border-gray-300 dark:border-gray-600">
                        {uniqueCategories.map((cat) => (
                            <button
                                key={cat}
                                onClick={() => {
                                    setActiveCategory(cat);
                                    setShowAll(false);
                                }}
                                className={`group relative px-4 text-sm font-medium transition-all duration-300 ${activeCategory === cat
                                    ? isDark ? 'text-white' : 'text-gray-900'
                                    : isDark ? 'text-gray-400 hover:text-gray-200' : 'text-gray-600 hover:text-gray-900'
                                    }`}
                            >
                                {cat}
                                <span className={`absolute bottom-0 left-0 right-0 h-0.5 bg-[#FD8100] transition-all duration-300 ${activeCategory === cat ? 'opacity-100 scale-x-100' : 'opacity-0 scale-x-0'}`} />
                                <span className={`absolute bottom-0 left-0 right-0 h-0.5 bg-[#FD8100] transition-all duration-300 opacity-0 scale-x-0 ${activeCategory !== cat ? 'group-hover:opacity-60 group-hover:scale-x-100' : ''}`} />
                            </button>
                        ))}
                    </div>
                    {(() => {
                        const categoryQuestions = allPossibleQuestions.filter((q) => questionToCategory[q] === activeCategory);
                        const initialVisibleCount = 3;
                        const visibleQuestions = showAll ? categoryQuestions : categoryQuestions.slice(0, initialVisibleCount);
                        const hasMoreQuestions = categoryQuestions.length > initialVisibleCount;

                        return (
                            <>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 mb-4">
                                    {visibleQuestions.map((question, localIdx) => {
                                        const globalIdx = allPossibleQuestions.indexOf(question);
                                        const Icon = icons[globalIdx % icons.length];
                                        const color = colors[globalIdx % colors.length];
                                        return (
                                            <button
                                                key={globalIdx}
                                                onClick={() => {
                                                    onQuestionSelect(question);
                                                    inputRef?.current?.focus();
                                                }}
                                                className={`group relative p-1 rounded-lg border transition-all duration-200 text-left hover:shadow-md hover:scale-[1.02] ${isDark
                                                    ? 'border-gray-600 bg-gray-700/30 hover:bg-gray-600/40'
                                                    : 'border-gray-300 bg-gray-50 hover:bg-gray-100'
                                                    }`}
                                                data-aos="fade-up"
                                                data-aos-delay={localIdx * 50}
                                            >
                                                <div className="absolute top-2 left-2">
                                                    <Icon size={15} className={`${color} ${isDark ? 'opacity-80' : ''}`} />
                                                </div>
                                                <p className="pl-7 text-sm font-medium">{question}</p>
                                            </button>
                                        );
                                    })}
                                </div>
                                {hasMoreQuestions && (
                                    <div className="flex justify-end">
                                        {!showAll ? (
                                            <button
                                                onClick={() => setShowAll(true)}
                                                className={`flex items-center gap-1 text-sm font-medium transition-colors group ${isDark ? 'text-blue-400 hover:text-blue-300' : 'text-blue-600 hover:text-blue-700'}`}
                                            >
                                                Show More
                                                <ChevronDown size={14} className="transition-transform group-hover:translate-y-0.5" />
                                            </button>
                                        ) : (
                                            <button
                                                onClick={() => setShowAll(false)}
                                                className={`flex items-center gap-1 text-sm font-medium transition-colors group ${isDark ? 'text-blue-400 hover:text-blue-300' : 'text-blue-600 hover:text-blue-700'}`}
                                            >
                                                Show Less
                                                <ChevronUp size={14} className="transition-transform group-hover:-translate-y-0.5" />
                                            </button>
                                        )}
                                    </div>
                                )}
                            </>
                        );
                    })()}
                </>
            ) : (
                <>
                    {(() => {
                        const visibleQuestions = showAll ? questionsToShow : questionsToShow.slice(0, initialCount);
                        const gridItems: JSX.Element[] = [];
                        let currentCategory: string | null = null;
                        visibleQuestions
                            .filter(q => !isDashboard || analyticalQuestions.includes(q))
                            .forEach((question) => {
                                const category = questionToCategory[question];
                                if (category !== currentCategory) {
                                    currentCategory = category;
                                    gridItems.push(
                                        <div key={`header-${category}`} className="col-span-1 md:col-span-2 lg:col-span-3">
                                            <h3 className={`text-md font-semibold ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>
                                                {category}
                                            </h3>
                                        </div>
                                    );
                                }
                                const idx = allPossibleQuestions.indexOf(question);
                                const Icon = icons[idx % icons.length];
                                const color = colors[idx % colors.length];
                                gridItems.push(
                                    <button
                                        key={idx}
                                        onClick={() => {
                                            onQuestionSelect(question);
                                            inputRef?.current?.focus();
                                        }}
                                        className={`group relative p-1 rounded-lg border transition-all duration-200 text-left hover:shadow-md hover:scale-[1.02] ${isDark
                                            ? 'border-gray-600 bg-gray-700/30 hover:bg-gray-600/40'
                                            : 'border-gray-300 bg-gray-50 hover:bg-gray-100'
                                            }`}
                                    >
                                        <div className="absolute top-2 left-2">
                                            <Icon size={15} className={`${color} ${isDark ? 'opacity-80' : ''}`} />
                                        </div>
                                        <p className="pl-7 text-sm font-medium">{question}</p>
                                    </button>
                                );
                            });
                        return <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 mb-4">{gridItems}</div>;
                    })()}
                    {questionsToShow.length > initialCount && (
                        <div className="flex justify-end">
                            {!showAll ? (
                                <button
                                    onClick={() => setShowAll(true)}
                                    className={`flex items-center gap-1 text-sm font-medium transition-colors group ${isDark ? 'text-blue-400 hover:text-blue-300' : 'text-blue-600 hover:text-blue-700'}`}
                                >
                                    Show More
                                    <ChevronDown size={14} className="transition-transform group-hover:translate-y-0.5" />
                                </button>
                            ) : (
                                <button
                                    onClick={() => setShowAll(false)}
                                    className={`flex items-center gap-1 text-sm font-medium transition-colors group ${isDark ? 'text-blue-400 hover:text-blue-300' : 'text-blue-600 hover:text-blue-700'}`}
                                >
                                    Show Less
                                    <ChevronUp size={14} className="transition-transform group-hover:-translate-y-0.5" />
                                </button>
                            )}
                        </div>
                    )}
                </>
            )}
        </div>
    );
};

export default SuggestedQuestions;