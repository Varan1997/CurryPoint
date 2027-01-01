import { Bell, Menu } from 'lucide-react';

export default function Header({ title, onMenuClick }) {
  return (
    <header className="sticky top-0 z-20 h-14 sm:h-16 bg-white border-b border-slate-200 flex items-center px-3 sm:px-6 justify-between gap-3 shadow-sm">
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-1 rounded-lg hover:bg-slate-100 transition-colors text-slate-600 shrink-0"
        >
          <Menu size={20} />
        </button>
        <h1 className="text-base sm:text-lg font-semibold text-slate-800 truncate">{title}</h1>
      </div>
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <button className="relative p-2 rounded-lg hover:bg-slate-100 transition-colors" aria-label="Notifications">
          <Bell size={20} className="text-slate-500" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-orange-500 rounded-full" />
        </button>
        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center">
          <span className="text-white text-xs font-bold">A</span>
        </div>
      </div>
    </header>
  );
}
