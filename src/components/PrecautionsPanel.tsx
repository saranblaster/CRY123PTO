import gsap from 'gsap';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Circle,
  Eye,
  KeyRound,
  Lock,
  ShieldCheck,
  Skull,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

interface TacticItem {
  id: string;
  title: string;
  severity: string;
  summary: string;
  example: string;
  spotIt: string;
}

interface ChecklistItem {
  id: string;
  title: string;
  detail: string;
}

const TACTIC_ICONS: Record<string, typeof ShieldCheck> = {
  unlimited_approval: KeyRound,
  seed_phishing: Lock,
  address_poisoning: Eye,
  kyc_airdrop: AlertTriangle,
  honeypot_rugpull: Skull,
};

export function PrecautionsPanel() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<'tactics' | 'checklist'>('tactics');
  const [selectedTacticId, setSelectedTacticId] = useState<string>('unlimited_approval');
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({
    hardware_wallet: false,
    revoke_approvals: false,
    verify_six_chars: false,
    bookmark_urls: false,
    never_share_seed: true,
  });

  const panelRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (panelRef.current) {
      gsap.fromTo(
        panelRef.current,
        { opacity: 0, y: 14 },
        { opacity: 1, y: 0, duration: 0.35, ease: 'power3.out' }
      );
    }
  }, []);

  useEffect(() => {
    if (contentRef.current) {
      gsap.fromTo(
        contentRef.current,
        { opacity: 0, y: 8 },
        { opacity: 1, y: 0, duration: 0.24, ease: 'power2.out' }
      );
    }
  }, [activeTab]);

  const rawTactics = t('precautions.tactics', { returnObjects: true });
  const tactics: TacticItem[] = Array.isArray(rawTactics) ? (rawTactics as TacticItem[]) : [];

  const rawChecklist = t('precautions.checklist', { returnObjects: true });
  const checklist: ChecklistItem[] = Array.isArray(rawChecklist) ? (rawChecklist as ChecklistItem[]) : [];

  const verifiedCount = checklist.filter((item) => checkedIds[item.id]).length;

  const toggleCheck = (id: string) => {
    setCheckedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <section
      ref={panelRef}
      aria-label={t('precautions.title')}
      className="pointer-events-auto flex max-h-[calc(100vh-155px)] w-full flex-col overflow-hidden rounded-xl border border-teal-500/35 bg-[#090f1d]/93 shadow-2xl md:w-[540px]"
    >
      {/* Header + Sub-tabs */}
      <div className="border-b border-slate-800/80 px-5 pt-4 pb-3.5">
        <h1 className="font-display flex items-center gap-2 text-lg font-bold text-slate-100">
          <ShieldCheck className="h-5 w-5 text-teal-400" />
          <span>{t('precautions.title')}</span>
        </h1>
        <p className="mt-1 text-xs leading-relaxed text-slate-400">{t('precautions.subtitle')}</p>

        <div
          role="tablist"
          aria-label="Precautions Sub-Sections"
          className="mt-3.5 flex gap-1.5 rounded-lg border border-slate-800 bg-slate-950/80 p-1"
        >
          <button
            role="tab"
            type="button"
            aria-selected={activeTab === 'tactics'}
            onClick={() => setActiveTab('tactics')}
            className={`min-h-[36px] flex-1 cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'tactics'
                ? 'bg-amber-500/20 text-amber-200 border border-amber-500/35'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {t('precautions.tabs.tactics')}
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={activeTab === 'checklist'}
            onClick={() => setActiveTab('checklist')}
            className={`min-h-[36px] flex-1 cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'checklist'
                ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/35'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {t('precautions.tabs.checklist')}
          </button>
        </div>
      </div>

      {/* Scrollable Interactive Content */}
      <div ref={contentRef} className="nexus-scroll flex-1 overflow-y-auto px-5 py-4">
        {activeTab === 'tactics' ? (
          <div className="space-y-2.5">
            {tactics.map((tactic) => {
              const Icon = TACTIC_ICONS[tactic.id] ?? AlertOctagon;
              const isOpen = selectedTacticId === tactic.id;
              return (
                <div
                  key={tactic.id}
                  className={`rounded-lg border transition-colors ${
                    isOpen
                      ? 'border-amber-500/45 bg-slate-950/90'
                      : 'border-slate-800/90 bg-slate-950/55 hover:border-slate-700'
                  }`}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setSelectedTacticId(isOpen ? '' : tactic.id)}
                    className="flex w-full cursor-pointer items-start justify-between gap-3 p-3.5 text-left"
                  >
                    <div className="flex items-start gap-2.5">
                      <Icon
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          isOpen ? 'text-amber-400' : 'text-slate-400'
                        }`}
                      />
                      <div>
                        <div className="text-xs font-bold text-slate-100">{tactic.title}</div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-400">{tactic.summary}</p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-md border border-red-500/35 bg-red-500/10 px-2 py-0.5 text-[10px] font-semibold text-red-300 whitespace-nowrap">
                      {tactic.severity}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="space-y-2.5 border-t border-slate-800/80 px-3.5 pt-3 pb-3.5 text-xs">
                      <div className="rounded-md border border-slate-800 bg-slate-900/75 p-2.5">
                        <div className="text-[11px] font-semibold text-cyan-300">
                          {t('precautions.exampleLabel')}
                        </div>
                        <p className="mt-1 leading-relaxed text-slate-300">{tactic.example}</p>
                      </div>
                      <div className="rounded-md border border-amber-500/30 bg-amber-500/10 p-2.5">
                        <div className="text-[11px] font-semibold text-amber-300">
                          {t('precautions.spotItLabel')}
                        </div>
                        <p className="mt-1 leading-relaxed text-amber-100">{tactic.spotIt}</p>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-3">
            {/* Progress Header */}
            <div className="flex items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs">
              <span className="font-medium text-emerald-200">{t('precautions.checklistProgress')}</span>
              <span className="font-mono-tabular font-bold text-emerald-300">
                {verifiedCount} / {checklist.length}
              </span>
            </div>

            <div className="space-y-2">
              {checklist.map((item) => {
                const checked = Boolean(checkedIds[item.id]);
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    onClick={() => toggleCheck(item.id)}
                    className={`flex w-full cursor-pointer items-start gap-3 rounded-lg border p-3.5 text-left transition-colors ${
                      checked
                        ? 'border-emerald-500/40 bg-emerald-500/10'
                        : 'border-slate-800 bg-slate-950/65 hover:border-slate-700'
                    }`}
                  >
                    {checked ? (
                      <CheckCircle2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-emerald-400" />
                    ) : (
                      <Circle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-slate-500" />
                    )}
                    <div>
                      <div
                        className={`text-xs font-semibold ${
                          checked ? 'text-emerald-200' : 'text-slate-100'
                        }`}
                      >
                        {item.title}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-400">{item.detail}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
