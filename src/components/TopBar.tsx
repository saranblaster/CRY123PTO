import { useTranslation } from 'react-i18next';
import type { LanguageCode, ModuleId } from '../types/cryptoguard';

interface TopBarProps {
  activeModule: ModuleId;
  onSelectModule: (mod: ModuleId) => void;
}

const LANGUAGES: { code: LanguageCode; label: string }[] = [
  { code: 'en', label: 'EN' },
  { code: 'ta', label: 'தமிழ்' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'te', label: 'తెలుగు' },
];

export function TopBar({ activeModule, onSelectModule }: TopBarProps) {
  const { t, i18n } = useTranslation();
  const currentLang = (i18n.language || 'en') as LanguageCode;

  const navItems: { id: ModuleId; label: string }[] = [
    { id: 'scanner', label: t('nav.scanner') },
    { id: 'tracker', label: t('nav.tracker') },
    { id: 'precautions', label: t('nav.precautions') },
    { id: 'assistant', label: t('nav.assistant') },
    { id: 'emergency', label: t('nav.emergency') },
  ];

  return (
    <header className="pointer-events-auto relative z-30 flex items-center justify-between gap-4 border-b border-slate-800/80 bg-[#080d18]/92 px-4 py-3 md:gap-8 md:px-6">
      {/* Zone 1: Single-element wordmark */}
      <button
        type="button"
        onClick={() => onSelectModule('scanner')}
        className="font-display shrink-0 cursor-pointer whitespace-nowrap text-lg font-bold tracking-wide text-slate-100 transition-colors hover:text-cyan-300 focus-visible:outline-2 focus-visible:outline-cyan-400"
      >
        {t('brand')}
      </button>

      {/* Zone 2: 4 concise single-line text navigation links */}
      <nav aria-label="Primary Modules" className="hidden items-center gap-6 md:flex">
        {navItems.map((item) => {
          const isActive = activeModule === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectModule(item.id)}
              className={`relative shrink-0 cursor-pointer whitespace-nowrap py-1 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-cyan-400 ${
                isActive ? 'text-cyan-300' : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {item.label}
              {isActive && (
                <span className="absolute right-0 bottom-0 left-0 h-0.5 bg-cyan-400" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Global Language Switcher */}
      <div
        role="group"
        aria-label="Language Switcher"
        className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-800 bg-slate-950/90 p-1"
      >
        {LANGUAGES.map((lang) => {
          const active = currentLang === lang.code;
          return (
            <button
              key={lang.code}
              type="button"
              onClick={() => i18n.changeLanguage(lang.code)}
              className={`min-h-[32px] shrink-0 cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-cyan-400 ${
                active
                  ? 'bg-cyan-500/20 text-cyan-200'
                  : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
              }`}
            >
              {lang.label}
            </button>
          );
        })}
      </div>
    </header>
  );
}
