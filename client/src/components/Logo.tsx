import React from 'react';

interface LogoProps {
  size?: string;
}

const Logo: React.FC<LogoProps> = ({ size = '16' }) => {
  const innerSize = (Math.floor(parseInt(size) / 2) + 2).toString();

  return (
    <div className={`relative w-${size} h-${size} mx-auto mb-6 flex items-center justify-center mt-4`}>
      <div className="absolute inset-0 rounded-full bg-gradient-to-br from-[#00437A] to-[#FD8100] opacity-40 blur-md"></div>
      <div className="absolute inset-[-20%] rounded-full border-[6px] border-transparent border-t-[#FD8100] border-r-[#1E5C99] animate-rotate-slow"></div>
      <div className="relative z-10 flex flex-col items-center justify-center">
        <img
          src="/cn_logo.png"
          alt="Logo"
          className={`relative w-${parseInt(innerSize) + 6} h-${parseInt(innerSize) + 6} object-contain rounded-full`}
        />
        <div className="absolute w-full h-full bg-[#FD8100]/30 blur-xl rounded-full animate-pulse"></div>
      </div>

      <style>
        {`
          @keyframes rotate-slow {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }

          .animate-rotate-slow {
            animation: rotate-slow 8s linear infinite;
          }
        `}
      </style>
    </div>
  );
};

export default Logo;