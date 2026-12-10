import gsap from 'gsap';
import { Activity, ArrowRight, Loader2, Network, Radio, TestTube2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { HoverNodeInfo } from '../three/NexusScene';
import type { DataProvenance, GraphWalletNode, TrackerGraphPayload } from '../types/cryptoguard';

interface TrackerOverlayProps {
  graphPayload: TrackerGraphPayload | null;
  hoverInfo: HoverNodeInfo | null;
  selectedNode: GraphWalletNode | null;
  onGraphLoaded: (payload: TrackerGraphPayload) => void;
  onSelectNode: (node: GraphWalletNode | null) => void;
}

const LIVE_VITALIK = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';
const LIVE_TORNADO = '0xd90e2f925DA726b50C4Ed8D0Fb90Ad053324F31b';

function ProvenanceBadge({ provenance }: { provenance: DataProvenance }) {
  const { t } = useTranslation();
  const isLive = provenance === 'LIVE_ONCHAIN';
  const isHybrid = provenance === 'HYBRID_ANALYSIS';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${
        isLive
          ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-200'
          : isHybrid
          ? 'border-cyan-500/45 bg-cyan-500/15 text-cyan-200'
          : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
      }`}
    >
      {isLive || isHybrid ? <Radio className="h-3 w-3" /> : <TestTube2 className="h-3 w-3" />}
      <span>{t(`provenance.${provenance}`)}</span>
    </span>
  );
}

export function TrackerOverlay({
  graphPayload,
  hoverInfo,
  selectedNode,
  onGraphLoaded,
  onSelectNode,
}: TrackerOverlayProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [scenario, setScenario] = useState<'phishing_drain' | 'verified_flow'>('phishing_drain');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const panelRef = useRef<HTMLDivElement | null>(null);
  const modalRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (panelRef.current) {
      gsap.fromTo(
        panelRef.current,
        { opacity: 0, x: -14 },
        { opacity: 1, x: 0, duration: 0.35, ease: 'power3.out' }
      );
    }
    void fetchGraph('phishing_drain', '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (selectedNode && modalRef.current) {
      gsap.fromTo(
        modalRef.current,
        { opacity: 0, scale: 0.96, y: 8 },
        { opacity: 1, scale: 1, y: 0, duration: 0.25, ease: 'power2.out' }
      );
    }
  }, [selectedNode]);

  async function fetchGraph(nextScenario: 'phishing_drain' | 'verified_flow', customQuery: string) {
    setLoading(true);
    setError(null);
    onSelectNode(null);
    try {
      const params = new URLSearchParams({ scenario: nextScenario });
      if (customQuery.trim()) params.set('query', customQuery.trim());
      const res = await fetch(`/api/tracker/graph?${params.toString()}`);
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error('Unexpected non-JSON response from tracker API.');
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load graph');
      onGraphLoaded(data as TrackerGraphPayload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load 3D graph');
    } finally {
      setLoading(false);
    }
  }

  const nodeById = new Map<string, GraphWalletNode>(
    (graphPayload?.nodes ?? []).map((n) => [n.id, n])
  );

  // Connected edges for hovered node
  const hoveredEdges =
    hoverInfo && graphPayload
      ? graphPayload.edges.filter(
          (e) => e.fromId === hoverInfo.node.id || e.toId === hoverInfo.node.id
        )
      : [];

  const primaryHoverEdge = hoveredEdges[0];
  const hoverSender = primaryHoverEdge ? nodeById.get(primaryHoverEdge.fromId) : undefined;
  const hoverReceiver = primaryHoverEdge ? nodeById.get(primaryHoverEdge.toId) : undefined;

  // Connected edges for selected modal node
  const selectedEdges =
    selectedNode && graphPayload
      ? graphPayload.edges.filter(
          (e) => e.fromId === selectedNode.id || e.toId === selectedNode.id
        )
      : [];

  return (
    <>
      {/* Left Control Overlay (keeps center 3D graph unobstructed) */}
      <section
        ref={panelRef}
        aria-label={t('tracker.title')}
        className="pointer-events-auto flex max-h-[calc(100vh-160px)] w-full flex-col overflow-hidden rounded-xl border border-slate-800/90 bg-[#090f1d]/92 shadow-2xl md:w-[405px]"
      >
        <div className="border-b border-slate-800/80 px-5 pt-4 pb-3.5">
          <h1 className="font-display flex items-center gap-2 text-lg font-bold text-slate-100">
            <Network className="h-4.5 w-4.5 text-cyan-400" />
            <span>{t('tracker.title')}</span>
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">{t('tracker.subtitle')}</p>

          {/* Simulated Scenario Segmented Tabs */}
          <div className="mt-3 flex gap-1.5 rounded-lg border border-slate-800 bg-slate-950/80 p-1">
            <button
              type="button"
              onClick={() => {
                setScenario('phishing_drain');
                setQuery('');
                void fetchGraph('phishing_drain', '');
              }}
              className={`min-h-[34px] flex-1 cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                scenario === 'phishing_drain' && !query
                  ? 'bg-red-500/20 text-red-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {t('tracker.scenarioPhishing')}
            </button>
            <button
              type="button"
              onClick={() => {
                setScenario('verified_flow');
                setQuery('');
                void fetchGraph('verified_flow', '');
              }}
              className={`min-h-[34px] flex-1 cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                scenario === 'verified_flow' && !query
                  ? 'bg-emerald-500/20 text-emerald-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {t('tracker.scenarioVerified')}
            </button>
          </div>

          {/* Live RPC Trace Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void fetchGraph(scenario, query);
            }}
            className="mt-2.5 flex gap-2"
          >
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('tracker.queryPlaceholder')}
              className="font-mono-tabular min-h-[38px] flex-1 rounded-lg border border-slate-700/80 bg-slate-950/90 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400 disabled:opacity-60 whitespace-nowrap"
            >
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Activity className="h-3.5 w-3.5" />}
              <span>{loading ? t('tracker.loading') : t('tracker.queryButton')}</span>
            </button>
          </form>

          {/* One-Click Live RPC Sample Buttons */}
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-slate-500">{t('tracker.livePresetsLabel')}</span>
            <button
              type="button"
              onClick={() => {
                setQuery(LIVE_VITALIK);
                void fetchGraph(scenario, LIVE_VITALIK);
              }}
              className="cursor-pointer rounded-md border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-200 transition-colors hover:bg-emerald-500/20"
            >
              {t('tracker.liveVitalik')}
            </button>
            <button
              type="button"
              onClick={() => {
                setQuery(LIVE_TORNADO);
                void fetchGraph(scenario, LIVE_TORNADO);
              }}
              className="cursor-pointer rounded-md border border-red-500/35 bg-red-500/10 px-2 py-0.5 text-[11px] font-medium text-red-200 transition-colors hover:bg-red-500/20"
            >
              {t('tracker.liveTornado')}
            </button>
          </div>
        </div>

        {/* Provenance & Edge Summary */}
        <div className="nexus-scroll flex-1 space-y-3 overflow-y-auto px-5 py-3.5">
          {error && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-200">
              {error}
            </div>
          )}

          {graphPayload && (
            <>
              <div className="rounded-lg border border-slate-800 bg-slate-950/75 p-3">
                <ProvenanceBadge provenance={graphPayload.provenance} />
                <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
                  {graphPayload.disclaimer}
                </p>
              </div>

              {/* Clickable Node Quick List */}
              <div className="space-y-1.5">
                {graphPayload.nodes.map((node) => {
                  const dotColor =
                    node.riskLevel === 'critical'
                      ? 'text-red-400'
                      : node.riskLevel === 'suspicious'
                      ? 'text-amber-400'
                      : node.riskLevel === 'safe'
                      ? 'text-emerald-400'
                      : 'text-cyan-400';
                  return (
                    <button
                      key={node.id}
                      type="button"
                      onClick={() => onSelectNode(node)}
                      className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-slate-950/55 px-3 py-2 text-left transition-colors hover:border-cyan-500/45 hover:bg-slate-900/80"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`truncate text-xs font-semibold ${dotColor}`}>{node.label}</span>
                          <span
                            className={`shrink-0 text-[10px] font-semibold ${
                              node.provenance === 'LIVE_ONCHAIN'
                                ? 'text-emerald-300'
                                : node.provenance === 'HYBRID_ANALYSIS'
                                ? 'text-cyan-300'
                                : 'text-amber-300/90'
                            }`}
                          >
                            {node.provenance === 'LIVE_ONCHAIN'
                              ? 'LIVE RPC'
                              : node.provenance === 'HYBRID_ANALYSIS'
                              ? 'HYBRID'
                              : 'SIMULATED'}
                          </span>
                        </div>
                        <div className="font-mono-tabular mt-0.5 truncate text-[11px] text-slate-400">
                          {node.address} · {node.balanceLabel}
                        </div>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </section>

      {/* Dynamic 3D Node Hover Tooltip */}
      {hoverInfo && !selectedNode && (
        <div
          style={{
            left: `${Math.min(window.innerWidth - 315, Math.max(16, hoverInfo.screenX + 14))}px`,
            top: `${Math.min(window.innerHeight - 255, Math.max(70, hoverInfo.screenY - 24))}px`,
          }}
          className="pointer-events-none fixed z-40 w-[295px] rounded-xl border border-cyan-500/45 bg-[#070d1a]/96 p-3 shadow-2xl"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-display truncate text-xs font-bold text-cyan-200">{hoverInfo.node.label}</span>
            <span className="shrink-0 text-[10px] font-semibold text-slate-400">
              {t(`risk.${hoverInfo.node.riskLevel}`)}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <span className="font-mono-tabular truncate text-[11px] text-slate-300">
              {hoverInfo.node.address}
            </span>
          </div>
          <div className="mt-1.5">
            <ProvenanceBadge provenance={hoverInfo.node.provenance} />
          </div>

          <div className="mt-2 grid grid-cols-2 gap-2 border-t border-slate-800 pt-2 text-[11px]">
            <div>
              <span className="text-slate-500">{t('tracker.balance')}: </span>
              <span className="font-mono-tabular text-slate-200">{hoverInfo.node.balanceLabel}</span>
            </div>
            <div>
              <span className="text-slate-500">{t('tracker.txCount')}: </span>
              <span className="font-mono-tabular text-slate-200">{hoverInfo.node.txCount}</span>
            </div>
          </div>

          {primaryHoverEdge ? (
            <div className="mt-2 space-y-1 border-t border-slate-800 pt-2 text-[11px] text-slate-300">
              <div className="truncate">
                <span className="text-slate-500">{t('tracker.sender')}: </span>
                <span className="font-mono-tabular text-slate-200">
                  {hoverSender?.address ?? primaryHoverEdge.fromId}
                </span>
              </div>
              <div className="truncate">
                <span className="text-slate-500">{t('tracker.receiver')}: </span>
                <span className="font-mono-tabular text-slate-200">
                  {hoverReceiver?.address ?? primaryHoverEdge.toId}
                </span>
              </div>
              <div>
                <span className="text-slate-500">{t('tracker.amount')}: </span>
                <span className="font-mono-tabular font-semibold text-cyan-300">{primaryHoverEdge.amount}</span>
              </div>
              <div>
                <span className="text-slate-500">{t('tracker.timestamp')}: </span>
                <span className="text-slate-200">{primaryHoverEdge.timestamp}</span>
              </div>
              <div>
                <span className="text-slate-500">{t('tracker.confirmation')}: </span>
                <span className="text-slate-200">{primaryHoverEdge.confirmationStatus}</span>
              </div>
            </div>
          ) : (
            hoverInfo.node.history[0] && (
              <div className="mt-2 space-y-1 border-t border-slate-800 pt-2 text-[11px] text-slate-300">
                <div className="truncate">
                  <span className="text-slate-500">{t('tracker.sender')}: </span>
                  <span className="font-mono-tabular text-slate-200">
                    {hoverInfo.node.history[0].direction === 'OUT'
                      ? hoverInfo.node.address
                      : hoverInfo.node.history[0].counterparty}
                  </span>
                </div>
                <div className="truncate">
                  <span className="text-slate-500">{t('tracker.receiver')}: </span>
                  <span className="font-mono-tabular text-slate-200">
                    {hoverInfo.node.history[0].direction === 'IN'
                      ? hoverInfo.node.address
                      : hoverInfo.node.history[0].counterparty}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">{t('tracker.amount')}: </span>
                  <span className="font-mono-tabular text-cyan-300">{hoverInfo.node.history[0].amount}</span>
                </div>
                <div>
                  <span className="text-slate-500">{t('tracker.timestamp')}: </span>
                  <span>{hoverInfo.node.history[0].timestamp}</span>
                </div>
                <div>
                  <span className="text-slate-500">{t('tracker.confirmation')}: </span>
                  <span>{hoverInfo.node.history[0].status}</span>
                </div>
              </div>
            )
          )}
          <div className="mt-2 text-[10px] font-medium text-cyan-400">{t('tracker.tooltipHint')}</div>
        </div>
      )}

      {/* Holographic Node Ledger Modal (opened when zooming/clicking into a 3D node) */}
      {selectedNode && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('tracker.nodeModalTitle')}
          className="pointer-events-auto fixed top-20 right-4 z-40 w-[min(460px,92vw)] rounded-xl border border-cyan-500/45 bg-[#080e1c]/95 shadow-2xl md:right-6"
        >
          <div ref={modalRef}>
            <div className="flex items-start justify-between gap-3 border-b border-slate-800 px-5 py-3.5">
              <div>
                <h2 className="font-display text-sm font-bold text-cyan-200">
                  {t('tracker.nodeModalTitle')}
                </h2>
                <div className="mt-0.5 text-[11px] text-slate-300">{selectedNode.label}</div>
                <div className="mt-1.5">
                  <ProvenanceBadge provenance={selectedNode.provenance} />
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSelectNode(null)}
                aria-label={t('tracker.closeModal')}
                className="flex min-h-[34px] min-w-[34px] cursor-pointer items-center justify-center rounded-lg border border-slate-800 text-slate-400 transition-colors hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="nexus-scroll max-h-[62vh] space-y-4 overflow-y-auto px-5 py-4 text-xs">
              <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-800 bg-slate-950/70 p-3">
                <div className="col-span-2">
                  <div className="text-[11px] text-slate-500">{t('tracker.address')}</div>
                  <div className="font-mono-tabular mt-0.5 break-all text-slate-100">
                    {selectedNode.address}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">{t('tracker.balance')}</div>
                  <div className="font-mono-tabular mt-0.5 font-semibold text-slate-100">
                    {selectedNode.balanceLabel}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">{t('tracker.txCount')}</div>
                  <div className="font-mono-tabular mt-0.5 font-semibold text-slate-100">
                    {selectedNode.txCount}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">{t('tracker.age')}</div>
                  <div className="mt-0.5 text-slate-200">{selectedNode.ageLabel}</div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">{t('tracker.role')}</div>
                  <div className="mt-0.5 capitalize text-slate-200">
                    {selectedNode.role.replace('_', ' ')}
                  </div>
                </div>
              </div>

              {/* Connected Graph Flows (explicit Sender, Receiver, Amount, Timestamp, Confirmation) */}
              {selectedEdges.length > 0 && (
                <div>
                  <h3 className="mb-2 text-xs font-semibold text-slate-300">
                    {t('tracker.edgeFlowsTitle')}
                  </h3>
                  <div className="space-y-2">
                    {selectedEdges.map((edge) => {
                      const fromNode = nodeById.get(edge.fromId);
                      const toNode = nodeById.get(edge.toId);
                      return (
                        <div
                          key={edge.id}
                          className="rounded-lg border border-slate-800/90 bg-slate-950/70 p-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono-tabular font-semibold text-cyan-300">
                              {edge.amount}
                            </span>
                            <ProvenanceBadge provenance={edge.provenance} />
                          </div>
                          <div className="mt-2 space-y-1 text-[11px]">
                            <div className="break-all">
                              <span className="text-slate-500">{t('tracker.sender')}: </span>
                              <span className="font-mono-tabular text-slate-200">
                                {fromNode ? `${fromNode.label} (${fromNode.address})` : edge.fromId}
                              </span>
                            </div>
                            <div className="break-all">
                              <span className="text-slate-500">{t('tracker.receiver')}: </span>
                              <span className="font-mono-tabular text-slate-200">
                                {toNode ? `${toNode.label} (${toNode.address})` : edge.toId}
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-500">{t('tracker.timestamp')}: </span>
                              <span className="text-slate-300">{edge.timestamp}</span>
                              <span aria-hidden="true"> · </span>
                              <span className="text-slate-500">{t('tracker.confirmation')}: </span>
                              <span className="text-slate-200">{edge.confirmationStatus}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <h3 className="mb-2 text-xs font-semibold text-slate-300">
                  {t('tracker.historyTitle')}
                </h3>
                <div className="space-y-2">
                  {selectedNode.history.map((h, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-slate-800/90 bg-slate-950/60 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-tabular text-[11px] font-semibold text-cyan-300">
                          {h.direction} · {h.amount}
                        </span>
                        <span
                          className={`text-[11px] font-medium ${
                            h.status === 'Flagged'
                              ? 'text-red-300'
                              : h.status === 'Pending'
                              ? 'text-amber-300'
                              : 'text-emerald-300'
                          }`}
                        >
                          {h.status}
                        </span>
                      </div>
                      <div className="mt-1 space-y-0.5 text-[11px] text-slate-300">
                        <div>
                          <span className="text-slate-500">{t('tracker.sender')}: </span>
                          <span className="font-mono-tabular">
                            {h.direction === 'OUT' ? selectedNode.address : h.counterparty}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500">{t('tracker.receiver')}: </span>
                          <span className="font-mono-tabular">
                            {h.direction === 'IN' ? selectedNode.address : h.counterparty}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500">{t('tracker.timestamp')}: </span>
                          <span>{h.timestamp}</span>
                        </div>
                      </div>
                      <div className="font-mono-tabular mt-1 text-[11px] text-slate-400">
                        {h.txHash}
                      </div>
                      <div className="mt-1 text-[11px] text-slate-300">{h.note}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
