import { Eye, EyeOff } from 'lucide-react';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AiAssistantPanel } from './components/AiAssistantPanel';
import { EmergencyCenter } from './components/EmergencyCenter';
import { NexusViewport } from './components/NexusViewport';
import { OrbitDock } from './components/OrbitDock';
import { PrecautionsPanel } from './components/PrecautionsPanel';
import { RiskScannerPanel } from './components/RiskScannerPanel';
import { TopBar } from './components/TopBar';
import { TrackerOverlay } from './components/TrackerOverlay';
import type { HoverNodeInfo } from './three/NexusScene';
import type { GraphWalletNode, ModuleId, RiskLevel, TrackerGraphPayload } from './types/cryptoguard';

export default function App() {
  const { t } = useTranslation();
  const [activeModule, setActiveModule] = useState<ModuleId>('scanner');
  const [riskLevel, setRiskLevel] = useState<RiskLevel>('neutral');
  const [isScanning, setIsScanning] = useState(false);
  const [isAiThinking, setIsAiThinking] = useState(false);

  const [graphPayload, setGraphPayload] = useState<TrackerGraphPayload | null>(null);
  const [hoverInfo, setHoverInfo] = useState<HoverNodeInfo | null>(null);
  const [selectedNode, setSelectedNode] = useState<GraphWalletNode | null>(null);

  const [orbitSpinSignal, setOrbitSpinSignal] = useState(0);
  const [resetSignal, setResetSignal] = useState(0);
  const [zenMode, setZenMode] = useState(false);

  const handleSelectModule = useCallback((mod: ModuleId) => {
    setActiveModule(mod);
    setZenMode(false);
    if (mod !== 'tracker') {
      setHoverInfo(null);
      setSelectedNode(null);
    }
  }, []);

  const handleScanStateChange = useCallback((risk: RiskLevel, scanning: boolean) => {
    setRiskLevel(risk);
    setIsScanning(scanning);
  }, []);

  return (
    <div className="relative flex h-screen w-screen flex-col overflow-hidden bg-[#05080f] text-slate-100">
      {/* Full-viewport Interactive 3D Nexus */}
      <NexusViewport
        activeModule={activeModule}
        riskLevel={riskLevel}
        isScanning={isScanning}
        isAiThinking={isAiThinking}
        graphPayload={graphPayload}
        focusedNode={selectedNode}
        orbitSpinSignal={orbitSpinSignal}
        resetSignal={resetSignal}
        onSelectModule={handleSelectModule}
        onHoverGraphNode={setHoverInfo}
        onClickGraphNode={setSelectedNode}
      />

      {/* Top Navigation & Instant Language Switcher */}
      <TopBar activeModule={activeModule} onSelectModule={handleSelectModule} />

      {/* Spatial HUD Layer (pointer-events-none wrapper preserves 3D canvas interactivity) */}
      <main className="pointer-events-none relative z-20 flex flex-1 flex-col justify-between p-3 md:p-5">
        <div className="flex items-start justify-between gap-4">
          {!zenMode && (
            <div className="w-full md:w-auto">
              {activeModule === 'scanner' && (
                <RiskScannerPanel onScanStateChange={handleScanStateChange} />
              )}
              {activeModule === 'tracker' && (
                <TrackerOverlay
                  graphPayload={graphPayload}
                  hoverInfo={hoverInfo}
                  selectedNode={selectedNode}
                  onGraphLoaded={setGraphPayload}
                  onSelectNode={setSelectedNode}
                />
              )}
              {activeModule === 'precautions' && <PrecautionsPanel />}
              {activeModule === 'assistant' && (
                <AiAssistantPanel onThinkingChange={setIsAiThinking} />
              )}
              {activeModule === 'emergency' && <EmergencyCenter />}
            </div>
          )}

          {/* Top-right compact 3D Inspect toggle & contextual status */}
          <div className="pointer-events-auto ml-auto hidden items-center gap-2 md:flex">
            <button
              type="button"
              onClick={() => setZenMode((v) => !v)}
              className="flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-800 bg-[#090f1d]/90 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-cyan-500/50 hover:text-cyan-200 whitespace-nowrap"
            >
              {zenMode ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              <span>{zenMode ? t('dock.show') : t('dock.hide')}</span>
            </button>
          </div>
        </div>
      </main>

      {/* Bottom 3D Orbit Wheel & Stage Controls */}
      <OrbitDock
        activeModule={activeModule}
        onSelectModule={handleSelectModule}
        onSpinOrbit={(dir) => setOrbitSpinSignal((s) => (dir > 0 ? Math.abs(s) + 1 : -(Math.abs(s) + 1)))}
        onResetCamera={() => setResetSignal((s) => s + 1)}
      />
    </div>
  );
}
