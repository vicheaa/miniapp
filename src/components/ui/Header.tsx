import { ChevronLeft } from "lucide-react";
import type { ReactNode } from 'react';

interface HeaderProps {
  title: string;
  subtitle?: string;
  onBack: () => void;
  backTitle?: string;
  rightAction?: ReactNode;
}

let lastBackClickTime = 0;

export default function Header({
  title,
  subtitle,
  onBack,
  backTitle = 'Back',
  rightAction,
}: HeaderProps) {
  const handleClick = () => {
    const now = Date.now();
    if (now - lastBackClickTime < 500) {
      return;
    }
    lastBackClickTime = now;
    onBack();
  };

  return (
    <header className="flex items-center justify-between px-1 pt-3 pb-2 bg-white w-full sticky top-0 z-40">
      <button
        type="button"
        onClick={handleClick}
        title={backTitle}
        className="p-0 shrink-0 border-none cursor-pointer flex items-center justify-center w-10 h-10 rounded-full transition-colors duration-200 active:bg-gray-100"
      >
        <ChevronLeft size={28}/>
      </button>

      <div className="flex-1 flex flex-col items-center justify-center overflow-hidden px-2">
        <h1 className="w-full text-center text-[18px] truncate m-0 font-semibold">
          {title}
        </h1>
        {subtitle && (
          <span className="w-full text-center text-[14px] truncate">
            {subtitle}
          </span>
        )}
      </div>

      <div className="w-10 shrink-0">{rightAction}</div>
    </header>
  );
}
