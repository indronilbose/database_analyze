import { Card, CardContent } from "@/components/ui/card";
import { LucideIcon } from "lucide-react";

interface StatCardProps {
    title: string;
    value: number;
    icon: LucideIcon;
    colorClass: string;
    borderColor: string;
    isDark: boolean;
}

const StatCard = ({
    title,
    value,
    icon: Icon,
    colorClass,
    borderColor,
    isDark,
}: StatCardProps) => (
    <Card
        className={`overflow-hidden transition-all duration-300 hover:shadow-sm border-t-2 ${isDark ? "bg-gray-900/40 border-gray-800" : "bg-white border-gray-100"
            }`}
        style={{ borderTopColor: borderColor }}
    >
        <CardContent className="p-4">
            <div className="flex items-center justify-between">
                <div>
                    <p className={`text-[11px] font-semibold uppercase tracking-wider ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                        {title}
                    </p>
                    <h3 className={`text-2xl font-bold mt-0.5 ${isDark ? "text-white" : "text-gray-900"}`}>
                        {value}
                    </h3>
                </div>
                <div className={`p-2 rounded-lg ${colorClass}`}>
                    <Icon className="w-4.5 h-4.5" />
                </div>
            </div>
        </CardContent>
    </Card>
);

export default StatCard;