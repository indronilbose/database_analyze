import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import { ArrowUpRight, BookMarked, BookOpen, Inbox, MessageCircle, MessageSquareDashed, Notebook, Sparkles, } from 'lucide-react';
import React, { useState } from 'react';

interface Question {
    question: string;
}

interface PredefinedQuestionsByDb {
    db_connection_id: string;
    db_name: string;
    db_type: string;
    predefined_questions: { [key: string]: Question[]; };
}

interface SuggestedQuestionsByDb {
    db_connection_id: string;
    db_name: string;
    db_type: string;
    suggested_questions: { [key: string]: Question[]; };
}

interface ChatErrorSuggestionsProps {
    questions: string[];
    onSelect: (question: string) => void;
    isDark: boolean;
    predefined_questions_by_db?: PredefinedQuestionsByDb[];
    suggested_questions_by_db?: SuggestedQuestionsByDb[];
    chat_type?: string;
}

const ChatErrorSuggestions: React.FC<ChatErrorSuggestionsProps> = ({
    questions = [],
    onSelect,
    isDark,
    predefined_questions_by_db = [],
    suggested_questions_by_db = [],
    chat_type = 'talksight',
}) => {
    const [isOpen, setIsOpen] = useState(false);
    const currentChatType = chat_type || 'talksight';

    const extractQuestion = (q: any): string => {
        if (typeof q === 'string') return q;
        if (q && typeof q === 'object' && q.question) return q.question;
        return '';
    };

    const hasFlatSuggestions = questions && questions.length > 0;
    const hasDbSuggestedQuestions = suggested_questions_by_db && suggested_questions_by_db.length > 0 &&
        suggested_questions_by_db.some(db =>
            db?.suggested_questions?.[currentChatType] &&
            db.suggested_questions[currentChatType].length > 0
        );
    const hasPredefinedQuestions = predefined_questions_by_db && predefined_questions_by_db.length > 0 &&
        predefined_questions_by_db.some(db =>
            db?.predefined_questions?.[currentChatType] &&
            db.predefined_questions[currentChatType].length > 0
        );
    const hasSuggestions = hasFlatSuggestions || hasDbSuggestedQuestions;
    if (!hasSuggestions && !hasPredefinedQuestions) return null;

    const defaultTab = hasPredefinedQuestions ? 'predefined' : 'suggested';

    const getPredefinedQuestionsForChatType = () => {
        return predefined_questions_by_db
            .filter(db => db?.predefined_questions?.[currentChatType] && db.predefined_questions[currentChatType].length > 0)
            .map(db => ({
                db_name: db.db_name,
                db_type: db.db_type,
                questions: db.predefined_questions[currentChatType].map(pq => extractQuestion(pq)),
            }));
    };

    const getSuggestedQuestionsForChatType = () => {
        if (!suggested_questions_by_db) return [];
        return suggested_questions_by_db
            .filter(db => db?.suggested_questions?.[currentChatType] && db.suggested_questions[currentChatType].length > 0)
            .map(db => ({
                db_name: db.db_name,
                db_type: db.db_type,
                questions: db.suggested_questions[currentChatType].map(sq => extractQuestion(sq)),
            }));
    };

    const predefinedQuestionsData = getPredefinedQuestionsForChatType();
    const dbSuggestedQuestionsData = getSuggestedQuestionsForChatType();

    const totalPredefined = predefinedQuestionsData.reduce((sum, d) => sum + d.questions.length, 0);
    const totalSuggested = dbSuggestedQuestionsData.reduce((sum, d) => sum + d.questions.length, 0) + (hasFlatSuggestions ? questions.length : 0);

    const handleQuestionClick = (question: string) => {
        if (!question) return;
        setIsOpen(false);
        onSelect(question);
    };

    /* ─── Shared Sub-components ─── */

    const DatabaseBadge = ({ name, type }: { name: string; type: string }) => (
        <div className="flex items-center gap-2 mb-3 mt-1">
            <Badge
                variant="outline"
                className={cn(
                    'px-2.5 py-0.5 rounded-full text-[10px] font-semibold border capitalize tracking-wide',
                    'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800'
                )}
            >
                {name}
            </Badge>
            <Badge
                variant="outline"
                className={cn(
                    'px-2.5 py-0.5 rounded-full text-[10px] font-semibold border capitalize tracking-wide',
                    type === 'mongodb' && 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800',
                    type === 'postgres' && 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-900/30 dark:text-indigo-300 dark:border-indigo-800',
                    type === 'mysql' && 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-900/30 dark:text-orange-300 dark:border-orange-800',
                    !['mongodb', 'postgres', 'mysql'].includes(type) && 'bg-gray-50 text-gray-700 border-gray-200 dark:bg-gray-900/30 dark:text-gray-300 dark:border-gray-800'
                )}
            >
                {type}
            </Badge>
        </div>
    );

    const QuestionCard = ({ question }: { question: string }) => (
        <button
            onClick={() => handleQuestionClick(question)}
            className={cn(
                'w-full group relative flex items-center gap-2.5 sm:gap-3 px-3 sm:px-4 py-2.5 sm:py-3 rounded-xl text-sm',
                'transition-all duration-300 ease-out',
                'hover:-translate-y-[2px] hover:shadow-lg',
                'border backdrop-blur-sm text-left',
                isDark
                    ? 'bg-gray-800/60 hover:bg-gray-700/80 text-gray-200 border-gray-700/60 hover:border-blue-500/40'
                    : 'bg-white hover:bg-blue-50/50 text-gray-700 border-gray-200/80 hover:border-blue-300/60',
                'shadow-sm'
            )}
        >
            <span
                className={cn(
                    'flex-shrink-0 flex items-center justify-center w-5 h-5 sm:w-6 sm:h-6 rounded-lg',
                    isDark
                        ? 'bg-gradient-to-br from-blue-600/20 to-indigo-600/20'
                        : 'bg-gradient-to-br from-blue-100 to-indigo-100'
                )}
            >
                <MessageCircle
                    size={12}
                    className={cn(
                        isDark ? 'text-blue-400' : 'text-blue-600'
                    )}
                />
            </span>
            <span className="flex-1 line-clamp-2 font-medium leading-relaxed text-xs sm:text-sm">
                {question}
            </span>
            <ArrowUpRight
                size={14}
                className={cn(
                    'flex-shrink-0 transition-all duration-300',
                    'group-hover:translate-x-0.5 group-hover:-translate-y-0.5',
                    isDark
                        ? 'text-gray-600 group-hover:text-blue-400'
                        : 'text-gray-300 group-hover:text-blue-500'
                )}
            />
        </button>
    );

    const QuestionsGroup = ({
        dbName,
        dbType,
        questionsList,
        showBadge = true,
    }: {
        dbName?: string;
        dbType?: string;
        questionsList: string[];
        showBadge?: boolean;
    }) => (
        <div
            className={cn(
                'rounded-xl sm:rounded-2xl p-3 sm:p-4 border',
                isDark
                    ? 'bg-gray-800/30 border-gray-700/40'
                    : 'bg-gradient-to-br from-gray-50/80 to-slate-50/60 border-gray-200/60'
            )}
        >
            {showBadge && dbName && dbType && (
                <DatabaseBadge name={dbName} type={dbType} />
            )}
            <div className="space-y-2">
                {questionsList.map((question, qIndex) => (
                    <QuestionCard
                        key={`q-${qIndex}`}
                        question={question}
                    />
                ))}
            </div>
        </div>
    );

    const EmptyState = ({ icon: Icon, message }: { icon: React.ElementType; message: string }) => (
        <div className="flex flex-col items-center justify-center py-12 gap-3">
            <div
                className={cn(
                    'p-4 rounded-2xl',
                    isDark
                        ? 'bg-gray-800/50'
                        : 'bg-gray-100/80'
                )}
            >
                <Icon
                    size={28}
                    className={cn(
                        isDark ? 'text-gray-500' : 'text-gray-400'
                    )}
                    strokeWidth={1.5}
                />
            </div>
            <p className={cn(
                'text-sm font-medium',
                isDark ? 'text-gray-500' : 'text-gray-400'
            )}>
                {message}
            </p>
        </div>
    );

    /* ─── Render ─── */

    return (
        <>
            <button
                onClick={() => setIsOpen(true)}
                className={cn(
                    'flex-shrink-0 group p-2 rounded-lg transition-all duration-300 transform hover:scale-110',
                    isDark
                        ? 'hover:bg-gray-700/80 text-gray-400 hover:text-blue-400'
                        : 'hover:bg-gray-100/90 text-gray-500 hover:text-blue-600'
                )}
                aria-label="View questions"
            >
                <Notebook
                    size={18}
                    className="transition-transform duration-300 group-hover:rotate-12"
                />
            </button>

            <Dialog open={isOpen} onOpenChange={setIsOpen}>
                <DialogContent
                    className={cn(
                        'sm:max-w-2xl sm:h-[550px] w-[95vw] max-h-[85vh] h-[80vh] overflow-hidden flex flex-col p-0 rounded-xl sm:rounded-2xl',
                        isDark
                            ? 'bg-gray-900 border-gray-700/80'
                            : 'bg-white border-gray-200'
                    )}
                >
                    {/* ─── Header ─── */}
                    <div className="px-4 sm:px-6 pt-4 sm:pt-6 pb-0">
                        <DialogHeader>
                            <DialogTitle className="flex items-center gap-3">
                                <div
                                    className={cn(
                                        'p-2 rounded-xl',
                                        isDark
                                            ? 'bg-gradient-to-br from-blue-600/20 to-indigo-600/20'
                                            : 'bg-gradient-to-br from-blue-100 to-indigo-100'
                                    )}
                                >
                                    <BookMarked
                                        size={18}
                                        className={cn(
                                            isDark ? 'text-blue-400' : 'text-blue-600'
                                        )}
                                    />
                                </div>
                                <span className={cn(
                                    'text-lg font-semibold',
                                    isDark ? 'text-gray-100' : 'text-gray-900'
                                )}>
                                    Question Suggestions
                                </span>
                            </DialogTitle>
                        </DialogHeader>

                        <Separator
                            className={cn(
                                'mt-4',
                                isDark ? 'bg-gray-800' : 'bg-gray-100'
                            )}
                        />
                    </div>

                    {/* ─── Tabs ─── */}
                    <Tabs defaultValue={defaultTab} className="flex-1 flex flex-col overflow-hidden px-4 sm:px-6 pt-3 sm:pt-4 pb-4 sm:pb-6">
                        <TabsList
                            className={cn(
                                'grid w-full grid-cols-2 h-11 p-1 rounded-xl',
                                isDark ? 'bg-gray-800/80' : 'bg-gray-100/80'
                            )}
                        >
                            <TabsTrigger
                                value="predefined"
                                className={cn(
                                    'flex items-center gap-2 rounded-lg text-sm font-medium transition-all duration-200',
                                    isDark
                                        ? 'data-[state=active]:bg-gray-700 data-[state=active]:text-white data-[state=active]:shadow-md text-gray-400'
                                        : 'data-[state=active]:bg-white data-[state=active]:text-gray-900 data-[state=active]:shadow-sm text-gray-500'
                                )}
                            >
                                <BookOpen size={14} />
                                <span>Predefined</span>
                                {totalPredefined > 0 && (
                                    <Badge
                                        variant="secondary"
                                        className={cn(
                                            'h-5 px-1.5 text-[10px] font-bold rounded-md ml-0.5',
                                            isDark
                                                ? 'bg-blue-900/40 text-blue-300 border-none'
                                                : 'bg-blue-100 text-blue-700 border-none'
                                        )}
                                    >
                                        {totalPredefined}
                                    </Badge>
                                )}
                            </TabsTrigger>
                            <TabsTrigger
                                value="suggested"
                                className={cn(
                                    'flex items-center gap-2 rounded-lg text-sm font-medium transition-all duration-200',
                                    isDark
                                        ? 'data-[state=active]:bg-gray-700 data-[state=active]:text-white data-[state=active]:shadow-md text-gray-400'
                                        : 'data-[state=active]:bg-white data-[state=active]:text-gray-900 data-[state=active]:shadow-sm text-gray-500'
                                )}
                            >
                                <Sparkles size={14} />
                                <span>Suggested</span>
                                {totalSuggested > 0 && (
                                    <Badge
                                        variant="secondary"
                                        className={cn(
                                            'h-5 px-1.5 text-[10px] font-bold rounded-md ml-0.5',
                                            isDark
                                                ? 'bg-violet-900/40 text-violet-300 border-none'
                                                : 'bg-violet-100 text-violet-700 border-none'
                                        )}
                                    >
                                        {totalSuggested}
                                    </Badge>
                                )}
                            </TabsTrigger>
                        </TabsList>

                        {/* ─── Predefined Tab ─── */}
                        <TabsContent
                            value="predefined"
                            className="flex-1 overflow-hidden mt-4"
                        >
                            <ScrollArea className="h-full pr-3">
                                {predefinedQuestionsData.length === 0 ? (
                                    <EmptyState icon={Inbox} message="No predefined questions available for this chat type." />
                                ) : (
                                    <div className="space-y-3 pb-2">
                                        {predefinedQuestionsData.map((dbData, dbIndex) => {
                                            return (
                                                <QuestionsGroup
                                                    key={`predef-${dbIndex}`}
                                                    dbName={dbData.db_name}
                                                    dbType={dbData.db_type}
                                                    questionsList={dbData.questions}
                                                    showBadge={true}
                                                />
                                            );
                                        })}
                                    </div>
                                )}
                            </ScrollArea>
                        </TabsContent>

                        {/* ─── Suggested Tab ─── */}
                        <TabsContent
                            value="suggested"
                            className="flex-1 overflow-hidden mt-4"
                        >
                            <ScrollArea className="h-full pr-3">
                                {!hasSuggestions ? (
                                    <EmptyState icon={MessageSquareDashed} message="No suggested questions available." />
                                ) : (
                                    <div className="space-y-3 pb-2">
                                        {dbSuggestedQuestionsData.map((dbData, dbIndex) => {
                                            return (
                                                <QuestionsGroup
                                                    key={`db-suggested-${dbIndex}`}
                                                    dbName={dbData.db_name}
                                                    dbType={dbData.db_type}
                                                    questionsList={dbData.questions}
                                                    showBadge={true}
                                                />
                                            );
                                        })}
                                        {questions.length > 0 && (
                                            <QuestionsGroup
                                                questionsList={questions.map(q => extractQuestion(q))}
                                                showBadge={false}
                                            />
                                        )}
                                    </div>
                                )}
                            </ScrollArea>
                        </TabsContent>
                    </Tabs>
                </DialogContent>
            </Dialog>
        </>
    );
};

export default ChatErrorSuggestions;