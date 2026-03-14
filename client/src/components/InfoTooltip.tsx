import React from "react";
import { Info } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger, } from "@/components/ui/tooltip";

interface InfoTooltipProps {
    content: React.ReactNode;
    className?: string;
}

const InfoTooltip: React.FC<InfoTooltipProps> = ({ content, className }) => {
    return (
        <TooltipProvider>
            <Tooltip delayDuration={300}>
                <TooltipTrigger asChild>
                    <button
                        type="button"
                        className="inline-flex items-center justify-center p-0.5 ml-1.5 rounded-full hover:bg-muted transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                        aria-label="More information"
                    >
                        <Info className={`w-4 h-4 text-muted-foreground ${className}`} />
                    </button>
                </TooltipTrigger>
                <TooltipContent
                    side="top"
                    align="center"
                    className="max-w-[280px] p-3 shadow-xl border-2 bg-popover text-popover-foreground rounded-lg"
                >
                    <div className="text-xs space-y-2">{content}</div>
                </TooltipContent>
            </Tooltip>
        </TooltipProvider>
    );
};

export default InfoTooltip;