import { cn } from "@/lib/utils";
import React from "react";

interface AudioWaveformAnimationProps {
  isDark?: boolean;
  className?: string;
}

const AudioWaveformAnimation: React.FC<AudioWaveformAnimationProps> = ({ isDark, className }) => {
  const bars = Array.from({ length: 48 });

  return (
    <div className={cn("flex items-center justify-center gap-[2px] h-6", className)}>
      {bars.map((_, i) => (
        <div
          key={i}
          className={cn(
            "w-[1.5px] rounded-full animate-waveform-bounce",
            isDark ? "bg-blue-400/80" : "bg-blue-600/80"
          )}
          style={{
            height: `${Math.max(4, 6 + Math.random() * 12)}px`,
            animationDelay: `${i * 0.05}s`,
            animationDuration: `${0.8 + Math.random() * 0.4}s`
          }}
        ></div>
      ))}
      <style>{`
                @keyframes waveform-bounce {
                    0%, 100% { transform: scaleY(1); opacity: 0.5; }
                    50% { transform: scaleY(1.8); opacity: 1; }
                }
                .animate-waveform-bounce {
                    animation: waveform-bounce ease-in-out infinite;
                    transform-origin: center;
                }
            `}</style>
    </div>
  );
};

export default AudioWaveformAnimation;