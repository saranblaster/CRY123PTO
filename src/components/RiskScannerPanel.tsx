import gsap from 'gsap';
import { AlertTriangle, CheckCircle2, FileSearch, Loader2, Search, ShieldCheck, ShieldX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DEMO_SCAN_PRESETS } from '../data/demoIntel';
import type { RiskLevel, ScanResult } from '../types/cryptoguard';

interface RiskScannerPanelProps {
  onScanStateChange: (risk: RiskLevel, scanning: boolean) => void;
}

type InnerTab = 'verdict' | 'methodology' | 'precautions';

export function RiskScannerPanel({ onScanStateChange }: RiskScannerPanelProps) {
  const { t, i18n } = useTranslation();
  const [target, setTarget] = useState(DEMO_SCAN_PRESETS[0].target);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [innerTab, setInnerTab] = useState<InnerTab>('verdict');

  const cardRef = useRef<HTMLDivElement | null>(null);
  const resultRef = useRef<HTMLDivElement | null>(null);
  const lastScannedTargetRef = useRef<string | null>(null);
  const initialMountLangRef = useRef(true);
  const activeAbortRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);

  useEffect(() => {
    if (cardRef.current) {
      gsap.fromTo(
        cardRef.current,
        { opacity: 0, y: 14 },
        { opacity: 1, y: 0, duration: 0.35, ease: 'power3.out' }
      );
    }
    void runScan(DEMO_SCAN_PRESETS[0].target);
    return () => {
      activeAbortRef.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (initialMountLangRef.current) {
      initialMountLangRef.current = false;
      return;
    }
    if (lastScannedTargetRef.current) {
      void runScan(lastScannedTargetRef.current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i18n.language]);

  useEffect(() => {
    if (result && resultRef.current) {
      gsap.fromTo(
        resultRef.current,
        { opacity: 0, y: 10 },
        { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out' }
      );
    }
  }, [result]);

  async function runScan(queryValue: string) {
    const trimmed = queryValue.trim();
    if (!trimmed) return;

    activeAbortRef.current?.abort();
    const controller = new AbortController();
    activeAbortRef.current = controller;
    const reqId = ++requestSeqRef.current;

    const timeoutId = window.setTimeout(() => {
      controller.abort();
    }, 10000);

    lastScannedTargetRef.current = trimmed;
    setLoading(true);
    setError(null);
    onScanStateChange('neutral', true);

    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ target: trimmed, language: i18n.language }),
        signal: controller.signal,
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error(`Unexpected response format from /api/analyze (HTTP ${res.status})`);
      }
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to analyze target');
      }
      if (reqId !== requestSeqRef.current) return;
      const scanResult = data as ScanResult;
      setResult(scanResult);
      setInnerTab('verdict');
      onScanStateChange(scanResult.riskLevel, false);
    } catch (err) {
      if (reqId !== requestSeqRef.current) return;
      if (err instanceof DOMException && err.name === 'AbortError') {
        setError('Scan timed out after 10s. Please retry or check network connectivity.');
      } else {
        const msg = err instanceof Error ? err.message : 'Scan request failed';
        setError(msg);
      }
      onScanStateChange('suspicious', false);
    } finally {
      window.clearTimeout(timeoutId);
      if (reqId === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }

  const riskAccent =
    result?.riskLevel === 'safe'
      ? 'text-emerald-300 border-emerald-500/35 bg-emerald-500/10'
      : result?.riskLevel === 'critical'
      ? 'text-red-300 border-red-500/40 bg-red-500/10'
      : result?.riskLevel === 'suspicious'
      ? 'text-amber-300 border-amber-500/40 bg-amber-500/10'
      : 'text-cyan-300 border-cyan-500/35 bg-cyan-500/10';

  const precautions = t('scanner.precautionsList', { returnObjects: true }) as {
    title: string;
    body: string;
  }[];

  return (
    <section
      ref={cardRef}
      aria-label={t('scanner.title')}
      className="pointer-events-auto flex max-h-[calc(100vh-155px)] w-full flex-col overflow-hidden rounded-xl border border-slate-800/90 bg-[#090f1d]/92 shadow-2xl md:w-[450px]"
    >
      <div className="border-b border-slate-800/80 px-5 pt-4 pb-3.5">
        <h1 className="font-display text-lg font-bold tracking-wide text-slate-100">
          {t('scanner.title')}
        </h1>
        <p className="mt-1 text-xs leading-relaxed text-slate-400">{t('scanner.subtitle')}</p>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runScan(target);
          }}
          className="mt-3 flex gap-2"
        >
          <input
            type="text"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            placeholder={t('scanner.inputPlaceholder')}
            className="font-mono-tabular min-h-[40px] flex-1 rounded-lg border border-slate-700/80 bg-slate-950/90 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap"
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
            <span>{loading ? t('scanner.scanning') : t('scanner.scanButton')}</span>
          </button>
        </form>

        {/* Sample Target Buttons */}
        <div className="mt-2.5">
          <div className="mb-1.5 text-[11px] font-medium text-slate-400">{t('scanner.presetsLabel')}</div>
          <div className="flex flex-wrap gap-1.5">
            {DEMO_SCAN_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setTarget(preset.target);
                  void runScan(preset.target);
                }}
                className="min-h-[30px] cursor-pointer rounded-md border border-slate-800 bg-slate-900/90 px-2.5 py-1 text-[11px] font-medium text-slate-300 transition-colors hover:border-cyan-500/50 hover:text-cyan-200 whitespace-nowrap"
              >
                {t(preset.labelKey)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Inner Navigation Tabs */}
      <div className="flex items-center gap-1 border-b border-slate-800/80 bg-slate-950/60 px-4 py-1.5">
        {(['verdict', 'methodology', 'precautions'] as InnerTab[]).map((tabKey) => {
          const active = innerTab === tabKey;
          return (
            <button
              key={tabKey}
              type="button"
              onClick={() => setInnerTab(tabKey)}
              className={`min-h-[32px] flex-1 cursor-pointer rounded-md px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                active ? 'bg-slate-800 text-cyan-200' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {t(`scanner.tabs.${tabKey}`)}
            </button>
          );
        })}
      </div>

      {/* Scrollable Results Area */}
      <div ref={resultRef} className="nexus-scroll flex-1 space-y-4 overflow-y-auto px-5 py-4">
        {error && (
          <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-200">
            {error}
          </div>
        )}

        {innerTab === 'verdict' && result && (
          <div className="space-y-4">
            {/* Risk Status & Provenance Header */}
            <div className={`rounded-lg border p-3.5 ${riskAccent}`}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {result.riskLevel === 'safe' ? (
                    <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-400" />
                  ) : result.riskLevel === 'critical' ? (
                    <ShieldX className="h-5 w-5 shrink-0 text-red-400" />
                  ) : (
                    <AlertTriangle className="h-5 w-5 shrink-0 text-amber-400" />
                  )}
                  <span className="font-display text-sm font-bold">{t(`risk.${result.riskLevel}`)}</span>
                </div>
                <span className="font-mono-tabular text-xs font-semibold">
                  {t('scanner.scoreLabel')}: {result.riskScore}/100
                </span>
              </div>

              <div className="mt-1.5 flex items-center gap-2 text-[11px] opacity-85">
                <span>{t(`provenance.${result.provenance}`)}</span>
                <span aria-hidden="true">·</span>
                <span className="uppercase">{result.targetType}</span>
              </div>

              <p className="mt-2.5 text-xs leading-relaxed text-slate-100">{result.formalVerdict}</p>
            </div>

            {/* Live On-Chain RPC Telemetry (if available) */}
            {result.liveOnChain && (
              <div className="rounded-lg border border-slate-800 bg-slate-950/75 p-3">
                <div className="text-[11px] font-semibold text-cyan-300">
                  {t('scanner.liveTelemetryTitle')} · {result.liveOnChain.network}
                </div>
                <div className="mt-2 grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <div className="text-slate-400">{t('scanner.balance')}</div>
                    <div className="font-mono-tabular mt-0.5 font-medium text-slate-100">
                      {result.liveOnChain.ethBalance}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">{t('scanner.nonce')}</div>
                    <div className="font-mono-tabular mt-0.5 font-medium text-slate-100">
                      {result.liveOnChain.txCount}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Live GoPlus Security API Telemetry (if checked) */}
            {result.goPlus?.checked && (
              <div
                className={`rounded-lg border p-3 ${
                  result.goPlus.flagged
                    ? 'border-red-500/40 bg-red-500/10'
                    : 'border-slate-800 bg-slate-950/75'
                }`}
              >
                <div
                  className={`text-[11px] font-semibold ${
                    result.goPlus.flagged ? 'text-red-300' : 'text-emerald-300'
                  }`}
                >
                  {t('scanner.goPlusTitle')}
                  {result.goPlus.dataSource ? ` · ${result.goPlus.dataSource}` : ''}
                </div>
                <div className="mt-1 text-xs text-slate-200">
                  {result.goPlus.flagged
                    ? `${t('scanner.goPlusFlagged')}: ${result.goPlus.flags.join(' · ')}`
                    : t('scanner.goPlusClean')}
                </div>
              </div>
            )}

            {/* Formal Decision Criteria List */}
            <div>
              <h2 className="mb-2 text-xs font-semibold text-slate-300">
                {t('scanner.formalCriteriaTitle')}
              </h2>
              <div className="divide-y divide-slate-800/80 rounded-lg border border-slate-800/90 bg-slate-950/55">
                {result.criteria.map((c) => (
                  <div key={c.id} className="p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {c.severity === 'pass' ? (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                        ) : c.severity === 'critical' ? (
                          <ShieldX className="h-3.5 w-3.5 shrink-0 text-red-400" />
                        ) : (
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                        )}
                        <span className="text-xs font-semibold text-slate-100">{c.label}</span>
                      </div>
                      <span className="font-mono-tabular shrink-0 text-[11px] text-slate-400">
                        +{c.weight}
                      </span>
                    </div>
                    <p className="mt-1 pl-5.5 text-[11px] leading-relaxed text-slate-400">{c.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {innerTab === 'methodology' && result && (
          <div className="space-y-4">
            <div>
              <h2 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
                <FileSearch className="h-3.5 w-3.5" />
                <span>{t('scanner.methodologyTitle')}</span>
              </h2>
              <ol className="space-y-2 rounded-lg border border-slate-800 bg-slate-950/60 p-3.5 text-xs leading-relaxed text-slate-300">
                {result.methodologySteps.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </div>

            {result.investigationRecord && (
              <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3.5 text-xs">
                <h3 className="font-semibold text-slate-200">{t('scanner.investigationArchiveTitle')}</h3>
                <div className="mt-2 space-y-1.5 text-[11px] text-slate-400">
                  <div>
                    <span className="text-slate-500">{t('scanner.recordId')}: </span>
                    <span className="font-mono-tabular text-slate-200">
                      {result.investigationRecord.recordId}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">{t('scanner.analystNote')}: </span>
                    <span className="text-slate-300">{result.investigationRecord.analystNote}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">{t('scanner.evidenceHash')}: </span>
                    <span className="font-mono-tabular text-slate-300">
                      {result.investigationRecord.evidenceHash}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {innerTab === 'precautions' && (
          <div className="space-y-3">
            {Array.isArray(precautions) &&
              precautions.map((item, idx) => (
                <div key={idx} className="rounded-lg border border-slate-800 bg-slate-950/60 p-3.5">
                  <h3 className="text-xs font-semibold text-cyan-200">{item.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">{item.body}</p>
                </div>
              ))}
          </div>
        )}
      </div>
    </section>
  );
}
