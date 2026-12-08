import { Download } from 'lucide-react';
import { AppView } from '../types';

interface TopBarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  onExportWord: () => void;
  isExporting: boolean;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'form', label: '标准表单' },
  { id: 'editor', label: '章节精编' },
  { id: 'analyzer', label: '文档解析' },
  { id: 'compliance', label: '合规核查' },
];

export function TopBar({ activeView, onSelectView, onExportWord, isExporting }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 bg-[#F7F5F0]/95 backdrop-blur-sm border-b border-[#E2DCD0] no-print">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Single-element brand wordmark */}
        <button
          type="button"
          onClick={() => onSelectView('form')}
          className="font-editorial text-lg font-bold tracking-tight text-stone-900 whitespace-nowrap shrink-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] rounded"
        >
          开题报告工作台
        </button>

        {/* Zone 2: 4 clean single-line navigation links */}
        <nav aria-label="主导航" className="hidden md:flex items-center gap-7">
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] rounded-sm ${
                  isActive ? 'text-[#1E3A8A]' : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 right-0 bottom-0 h-[2px] bg-[#1E3A8A]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={onExportWord}
            disabled={isExporting}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1E3A8A] hover:bg-[#172E6E] disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#1E3A8A]"
          >
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{isExporting ? '正在导出...' : '导出 Word'}</span>
          </button>
        </div>
      </div>

      {/* Mobile compact single-row navigation (total sticky height stays < 12% on 844px mobile) */}
      <nav
        aria-label="移动端主导航"
        className="md:hidden border-t border-[#E6E0D4] px-3 flex items-center justify-between gap-1 overflow-x-auto"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`py-2.5 px-2.5 text-xs font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                isActive
                  ? 'text-[#1E3A8A] border-[#1E3A8A]'
                  : 'text-stone-600 border-transparent hover:text-stone-900'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
