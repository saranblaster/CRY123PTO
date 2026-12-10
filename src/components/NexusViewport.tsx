import { useEffect, useRef, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { NexusSceneController, type HoverNodeInfo } from '../three/NexusScene';
import type { GraphWalletNode, ModuleId, RiskLevel, TrackerGraphPayload } from '../types/cryptoguard';

interface NexusViewportProps {
  activeModule: ModuleId;
  riskLevel: RiskLevel;
  isScanning: boolean;
  isAiThinking: boolean;
  graphPayload: TrackerGraphPayload | null;
  focusedNode: GraphWalletNode | null;
  orbitSpinSignal: number;
  resetSignal: number;
  onSelectModule: (mod: ModuleId) => void;
  onHoverGraphNode: (info: HoverNodeInfo | null) => void;
  onClickGraphNode: (node: GraphWalletNode) => void;
}

export function NexusViewport({
  activeModule,
  riskLevel,
  isScanning,
  isAiThinking,
  graphPayload,
  focusedNode,
  orbitSpinSignal,
  resetSignal,
  onSelectModule,
  onHoverGraphNode,
  onClickGraphNode,
}: NexusViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<NexusSceneController | null>(null);
  const [fallbackMessage, setFallbackMessage] = useState<string | null>(null);

  const callbacksRef = useRef({ onSelectModule, onHoverGraphNode, onClickGraphNode });
  callbacksRef.current = { onSelectModule, onHoverGraphNode, onClickGraphNode };

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const controller = new NexusSceneController(el, {
      onSelectModule: (m) => callbacksRef.current.onSelectModule(m),
      onHoverGraphNode: (info) => callbacksRef.current.onHoverGraphNode(info),
      onClickGraphNode: (node) => callbacksRef.current.onClickGraphNode(node),
      onWebGlFallback: (reason) => setFallbackMessage(reason),
    });
    controllerRef.current = controller;

    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    controllerRef.current?.setModule(activeModule);
  }, [activeModule]);

  useEffect(() => {
    controllerRef.current?.setRiskState(riskLevel, isScanning);
  }, [riskLevel, isScanning]);

  useEffect(() => {
    controllerRef.current?.setAiThinking(isAiThinking);
  }, [isAiThinking]);

  useEffect(() => {
    controllerRef.current?.setTrackerGraph(graphPayload);
  }, [graphPayload]);

  useEffect(() => {
    if (focusedNode) {
      controllerRef.current?.focusGraphNode(focusedNode);
    }
  }, [focusedNode]);

  useEffect(() => {
    if (orbitSpinSignal !== 0) {
      const step = (Math.PI * 2) / 5;
      controllerRef.current?.rotateOrbit(orbitSpinSignal > 0 ? step : -step);
    }
  }, [orbitSpinSignal]);

  useEffect(() => {
    if (resetSignal > 0) {
      controllerRef.current?.resetCamera();
    }
  }, [resetSignal]);

  return (
    <div className="fixed inset-0 z-0 bg-[#05080f]">
      <div ref={mountRef} className="h-full w-full" aria-label="Interactive 3D Blockchain Security Scene" />
      {fallbackMessage && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-radial from-slate-900 via-[#05080f] to-[#05080f] p-6 text-center">
          <ShieldAlert className="mb-3 h-12 w-12 text-cyan-400" />
          <p className="font-display text-lg font-semibold text-slate-100">3D Spatial Fallback Active</p>
          <p className="mt-1 max-w-md text-sm text-slate-400">{fallbackMessage}</p>
        </div>
      )}
    </div>
  );
}
