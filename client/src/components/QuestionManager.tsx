import { Check, Edit2, Plus, Trash2, X } from "lucide-react";
import React, { useState } from "react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

interface QuestionManagerProps {
    title: string;
    questions: { question: string }[];
    onChange: (questions: { question: string }[]) => void;
    placeholder?: string;
}

const QuestionManager: React.FC<QuestionManagerProps> = ({
    title,
    questions,
    onChange,
    placeholder = "Enter a question",
}) => {
    const [newQuestion, setNewQuestion] = useState("");
    const [editingIndex, setEditingIndex] = useState<number | null>(null);
    const [editingText, setEditingText] = useState("");

    const addQuestion = () => {
        if (newQuestion.trim()) {
            onChange([...questions, { question: newQuestion.trim() }]);
            setNewQuestion("");
        }
    };

    const removeQuestion = (index: number) => {
        onChange(questions.filter((_, i) => i !== index));
        if (editingIndex === index) {
            setEditingIndex(null);
            setEditingText("");
        }
    };

    const startEditing = (index: number) => {
        setEditingIndex(index);
        setEditingText(questions[index].question);
    };

    const saveEdit = (index: number) => {
        if (editingText.trim()) {
            const updatedQuestions = [...questions];
            updatedQuestions[index] = { question: editingText.trim() };
            onChange(updatedQuestions);
            setEditingIndex(null);
            setEditingText("");
        }
    };

    const cancelEdit = () => {
        setEditingIndex(null);
        setEditingText("");
    };

    return (
        <div className="space-y-4 scrollable-content">
            <label className="block text-sm font-bold text-gray-700 dark:text-gray-200  tracking-wider mb-1 scrollable-content">
                {title}
            </label>
            <div className="flex gap-2">
                <Input
                    value={newQuestion}
                    onChange={(e) => setNewQuestion(e.target.value)}
                    placeholder={placeholder}
                    onKeyDown={(e) => {
                        if (e.key === "Enter") {
                            e.preventDefault();
                            addQuestion();
                        }
                    }}
                    className="flex-1 h-10 border-gray-300 dark:border-gray-600 focus:ring-blue-500"
                />
                <Button
                    type="button"
                    onClick={addQuestion}
                    size="icon"
                    disabled={!newQuestion.trim()}
                    className="bg-[#00437A] hover:bg-[#003366] text-white h-10 w-10 shrink-0 disabled:opacity-50"
                >
                    <Plus className="w-5 h-5" />
                </Button>
            </div>
            <div className="space-y-3 max-h-64 overflow-y-auto pr-1 scrollable-content">
                {(questions || []).length > 0 ? (
                    (questions || []).map((q, index) => (
                        <div
                            key={index}
                            className={`flex items-start justify-between p-3 rounded-lg border transition-all ${editingIndex === index
                                ? "bg-blue-50/50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800"
                                : "bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 hover:shadow-sm"
                                }`}
                        >
                            <div className="flex-1 mr-2 pt-1">
                                {editingIndex === index ? (
                                    <Input
                                        value={editingText}
                                        onChange={(e) => setEditingText(e.target.value)}
                                        className="h-8 py-1 text-sm focus-visible:ring-1"
                                        autoFocus
                                        onKeyDown={(e) => {
                                            if (e.key === "Enter") saveEdit(index);
                                            if (e.key === "Escape") cancelEdit();
                                        }}
                                    />
                                ) : (
                                    <span
                                        className="text-sm leading-relaxed text-gray-700 dark:text-gray-300 cursor-pointer hover:text-blue-600 dark:hover:text-blue-400 block break-words"
                                        onClick={() => startEditing(index)}
                                    >
                                        {q.question}
                                    </span>
                                )}
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                                {editingIndex === index ? (
                                    <>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => saveEdit(index)}
                                            className="h-8 w-8 p-0 text-green-600 hover:text-green-700 hover:bg-green-50 dark:hover:bg-green-900/20"
                                        >
                                            <Check className="w-4 h-4" />
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={cancelEdit}
                                            className="h-8 w-8 p-0 text-gray-500 hover:text-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700"
                                        >
                                            <X className="w-4 h-4" />
                                        </Button>
                                    </>
                                ) : (
                                    <>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => startEditing(index)}
                                            className="h-8 w-8 p-0 text-blue-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20"
                                        >
                                            <Edit2 className="w-3.5 h-3.5" />
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => removeQuestion(index)}
                                            className="h-8 w-8 p-0 text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </Button>
                                    </>
                                )}
                            </div>
                        </div>
                    ))
                ) : (
                    <div className="text-center py-4 rounded-lg bg-gray-50/50 dark:bg-gray-800/50 border border-dashed border-gray-200 dark:border-gray-700">
                        <p className="text-xs text-gray-500 italic">No questions added yet.</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default QuestionManager;