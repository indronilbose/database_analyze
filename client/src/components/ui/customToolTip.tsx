import { useState } from "react";

export const CustomTooltip: React.FC<{ children: React.ReactNode; content: React.ReactNode }> = ({ children, content }) => {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <div className="relative inline-block w-full">
      <div
        onMouseEnter={() => setIsVisible(true)}
        onMouseLeave={() => setIsVisible(false)}
        className="w-full"
      >
        {children}
      </div>
      {isVisible && (
        <div className="absolute top-full mt-2 left-0 bg-gray-900 text-white p-4 rounded-lg shadow-xl max-w-md border border-gray-700 z-50 animate-fade-in-sheet">
          {content}
        </div>
      )}
    </div>
  );
};