import { ChevronDown, ChevronUp, RotateCcw, RotateCw, Compass } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ModuleId } from '../types/cryptoguard';

interface OrbitDockProps {
  activeModule: ModuleId;
  onSelectModule: (mod: ModuleId) => void;
  onSpinOrbit: (dir: 1 | -1) => void;
  onResetCamera: () => void;
}

const ORBIT_ORDER: ModuleId[] = ['scanner', 'tracker', 'precautions', 'assistant', 'emergency'];

export function OrbitDock({
  activeModule,
  onSelectModule,
  onSpinOrbit,
  onResetCamera,
}: OrbitDockProps) {
  const { t } = useTranslation();
  const [collapsed, setCollapsed] = useState(false);

  const stageText =
    activeModule === 'scanner'
      ? t('dock.stageBefore')
      : activeModule === 'tracker'
      ? t('dock.stageDuring')
      : activeModule === 'precautions'
      ? t('dock.stagePrecautions')
      : activeModule === 'emergency'
      ? t('dock.stageAfter')
      : t('nav.assistant');

  const handleWheelStep = (dir: 1 | -1) => {
    const idx = ORBIT_ORDER.indexOf(activeModule);
    const nextIdx = (idx + dir + ORBIT_ORDER.length) % ORBIT_ORDER.length;
    onSelectModule(ORBIT_ORDER[nextIdx]);
  };

  return (
    <div className="pointer-events-none fixed bottom-3 left-1/2 z-30 flex w-[min(900px,95vw)] -translate-x-1/2 flex-col items-center">
      {/* Collapse/Expand Dock Handle */}
      <button
        type="button"
        onClick={() => setCollapsed((v) => !v)}
        className="pointer-events-auto mb-1.5 flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded-t-lg border border-b-0 border-slate-700/70 bg-[#090f1d]/92 px-3.5 py-1 text-xs font-medium text-slate-300 transition-colors hover:text-cyan-300 focus-visible:outline-2 focus-visible:outline-cyan-400"
      >
        {collapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        <span className="whitespace-nowrap">{collapsed ? t('dock.show') : t('dock.hide')}</span>
      </button>

      {!collapsed && (
        <div className="pointer-events-auto flex w-full flex-col gap-2 rounded-xl border border-slate-700/70 bg-[#090f1d]/94 px-3 py-2.5 shadow-2xl md:flex-row md:items-center md:justify-between md:px-4">
          {/* Interactive 3D Orbit Dial Controls */}
          <div className="flex items-center justify-between gap-2 md:justify-start">
            <span className="text-xs font-medium text-slate-400 whitespace-nowrap">{stageText}</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  onSpinOrbit(-1);
                  handleWheelStep(-1);
                }}
                aria-label={t('dock.rotateLeft')}
                title={t('dock.rotateLeft')}
                className="flex min-h-[36px] min-w-[36px] cursor-pointer items-center justify-center rounded-lg border border-slate-800 bg-slate-900/90 text-slate-300 transition-colors hover:border-cyan-500/50 hover:text-cyan-300"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onSpinOrbit(1);
                  handleWheelStep(1);
                }}
                aria-label={t('dock.rotateRight')}
                title={t('dock.rotateRight')}
                className="flex min-h-[36px] min-w-[36px] cursor-pointer items-center justify-center rounded-lg border border-slate-800 bg-slate-900/90 text-slate-300 transition-colors hover:border-cyan-500/50 hover:text-cyan-300"
              >
                <RotateCw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onResetCamera}
                aria-label={t('dock.resetView')}
                title={t('dock.resetView')}
                className="flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/90 px-2.5 text-xs font-medium text-slate-300 transition-colors hover:border-cyan-500/50 hover:text-cyan-300 whitespace-nowrap"
              >
                <Compass className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t('dock.resetView')}</span>
              </button>
            </div>
          </div>

          {/* Spatial Orbital Module Selector (also works on mobile where TopBar nav hides) */}
          <div className="flex items-center gap-1 overflow-x-auto rounded-lg border border-slate-800/90 bg-slate-950/90 p-1">
            {ORBIT_ORDER.map((mod) => {
              const active = activeModule === mod;
              const isEmergency = mod === 'emergency';
              return (
                <button
                  key={mod}
                  type="button"
                  onClick={() => onSelectModule(mod)}
                  className={`min-h-[36px] shrink-0 cursor-pointer whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-cyan-400 ${
                    active
                      ? isEmergency
                        ? 'bg-red-500/25 text-red-200'
                        : 'bg-cyan-500/20 text-cyan-200'
                      : isEmergency
                      ? 'text-red-300/80 hover:bg-red-500/10 hover:text-red-200'
                      : 'text-slate-400 hover:bg-slate-800/80 hover:text-slate-100'
                  }`}
                >
                  {t(`nav.${mod}`)}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
