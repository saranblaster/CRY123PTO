import gsap from 'gsap';
import { CheckCircle2, FileDown, PhoneCall, ShieldAlert } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { FraudReportInput, LanguageCode } from '../types/cryptoguard';
import { generateFraudReportPdf } from '../utils/pdfReport';

export function EmergencyCenter() {
  const { t, i18n } = useTranslation();
  const panelRef = useRef<HTMLDivElement | null>(null);

  const [form, setForm] = useState<FraudReportInput>({
    victimName: '',
    contactPhone: '',
    contactEmail: '',
    compromisedWallet: '',
    scammerWallet: '',
    txHashes: '',
    network: 'Ethereum (ERC-20)',
    amountLostCrypto: '',
    amountLostInr: '',
    incidentDate: new Date().toISOString().slice(0, 16),
    scamCategory: 'phishing',
    description: '',
  });
  const [statusMsg, setStatusMsg] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  useEffect(() => {
    if (panelRef.current) {
      gsap.fromTo(
        panelRef.current,
        { opacity: 0, y: 14 },
        { opacity: 1, y: 0, duration: 0.35, ease: 'power3.out' }
      );
    }
  }, []);

  const checklist = t('emergency.checklist', { returnObjects: true }) as string[];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if ((!form.scammerWallet.trim() && !form.txHashes.trim()) || !form.description.trim()) {
      setStatusMsg({ type: 'error', text: t('emergency.validationError') });
      return;
    }

    const rawSteps = t('emergency.pdfSteps', { returnObjects: true });
    const pdfSteps = Array.isArray(rawSteps) ? (rawSteps as string[]) : [];

    generateFraudReportPdf(
      {
        ...form,
        scamCategory: t(`emergency.categories.${form.scamCategory}`),
      },
      {
        language: (i18n.language || 'en') as LanguageCode,
        stepsTitle: t('emergency.pdfStepsTitle'),
        steps: pdfSteps,
      }
    );
    setStatusMsg({ type: 'success', text: t('emergency.pdfSuccess') });
  };

  return (
    <section
      ref={panelRef}
      aria-label={t('emergency.title')}
      className="pointer-events-auto flex max-h-[calc(100vh-155px)] w-full flex-col overflow-hidden rounded-xl border border-red-500/35 bg-[#0b0e19]/94 shadow-2xl md:w-[500px]"
    >
      <div className="border-b border-slate-800/80 px-5 pt-4 pb-3">
        <h1 className="font-display flex items-center gap-2 text-lg font-bold text-red-200">
          <ShieldAlert className="h-5 w-5 text-red-400" />
          <span>{t('emergency.title')}</span>
        </h1>
        <p className="mt-1 text-xs leading-relaxed text-slate-400">{t('emergency.subtitle')}</p>
      </div>

      <div className="nexus-scroll flex-1 space-y-4 overflow-y-auto px-5 py-4">
        {/* India 1930 & cybercrime.gov.in High-Priority Card */}
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-red-200">
              <PhoneCall className="h-4 w-4 text-red-400" />
              <span>{t('emergency.helplineTitle')}</span>
            </div>
            <span className="font-mono-tabular text-xs font-semibold text-red-200">1930</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-200">{t('emergency.helplineDesc')}</p>
          <a
            href="https://cybercrime.gov.in"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-block text-xs font-semibold text-cyan-300 underline underline-offset-4 hover:text-cyan-200"
          >
            {t('emergency.portalLinkLabel')}
          </a>
        </div>

        {/* First-Hour Checklist */}
        <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3.5">
          <h2 className="text-xs font-semibold text-slate-200">{t('emergency.checklistTitle')}</h2>
          <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-300">
            {Array.isArray(checklist) && checklist.map((step, i) => <li key={i}>{step}</li>)}
          </ul>
        </div>

        {/* Structured PDF Fraud Report Form */}
        <form onSubmit={handleSubmit} className="space-y-3 rounded-lg border border-slate-800 bg-slate-950/60 p-4">
          <h2 className="font-display text-sm font-bold text-slate-100">{t('emergency.formTitle')}</h2>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">{t('emergency.fields.victimName')}</label>
              <input
                type="text"
                value={form.victimName}
                onChange={(e) => setForm({ ...form, victimName: e.target.value })}
                className="min-h-[36px] w-full rounded-md border border-slate-700/80 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">{t('emergency.fields.contactPhone')}</label>
              <input
                type="text"
                value={form.contactPhone}
                onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                className="font-mono-tabular min-h-[36px] w-full rounded-md border border-slate-700/80 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">{t('emergency.fields.contactEmail')}</label>
              <input
                type="email"
                value={form.contactEmail}
                onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                className="min-h-[36px] w-full rounded-md border border-slate-700/80 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">{t('emergency.fields.network')}</label>
              <input
                type="text"
                value={form.network}
                onChange={(e) => setForm({ ...form, network: e.target.value })}
                className="min-h-[36px] w-full rounded-md border border-slate-700/80 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] text-slate-400">{t('emergency.fields.compromisedWallet')}</label>
            <input
              type="text"
              value={form.compromisedWallet}
              onChange={(e) => setForm({ ...form, compromisedWallet: e.target.value })}
              placeholder="0x..."
              className="font-mono-tabular min-h-[36px] w-full rounded-md border border-slate-700/80 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] text-slate-400">{t('emergency.fields.scammerWallet')}</label>
            <input
              type="text"
              value={form.scammerWallet}
              onChange={(e) => setForm({ ...form, scammerWallet: e.target.value })}
              placeholder="0x..."
              className="font-mono-tabular min-h-[36px] w-full rounded-md border border-slate-700/80 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] text-slate-400">{t('emergency.fields.txHashes')}</label>
            <input
              type="text"
              value={form.txHashes}
              onChange={(e) => setForm({ ...form, txHashes: e.target.value })}
              placeholder="0x..."
              className="font-mono-tabular min-h-[36px] w-full rounded-md border border-slate-700/80 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">{t('emergency.fields.amountLostCrypto')}</label>
              <input
                type="text"
                value={form.amountLostCrypto}
                onChange={(e) => setForm({ ...form, amountLostCrypto: e.target.value })}
                className="font-mono-tabular min-h-[36px] w-full rounded-md border border-slate-700/80 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">{t('emergency.fields.amountLostInr')}</label>
              <input
                type="text"
                value={form.amountLostInr}
                onChange={(e) => setForm({ ...form, amountLostInr: e.target.value })}
                className="font-mono-tabular min-h-[36px] w-full rounded-md border border-slate-700/80 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">{t('emergency.fields.incidentDate')}</label>
              <input
                type="datetime-local"
                value={form.incidentDate}
                onChange={(e) => setForm({ ...form, incidentDate: e.target.value })}
                className="font-mono-tabular min-h-[36px] w-full rounded-md border border-slate-700/80 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">{t('emergency.fields.scamCategory')}</label>
              <select
                value={form.scamCategory}
                onChange={(e) => setForm({ ...form, scamCategory: e.target.value })}
                className="min-h-[36px] w-full rounded-md border border-slate-700/80 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
              >
                <option value="phishing">{t('emergency.categories.phishing')}</option>
                <option value="investment">{t('emergency.categories.investment')}</option>
                <option value="taskScam">{t('emergency.categories.taskScam')}</option>
                <option value="impersonation">{t('emergency.categories.impersonation')}</option>
                <option value="other">{t('emergency.categories.other')}</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] text-slate-400">{t('emergency.fields.description')}</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-md border border-slate-700/80 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          {statusMsg && (
            <div
              className={`flex items-center gap-2 rounded-md border p-2.5 text-xs ${
                statusMsg.type === 'error'
                  ? 'border-red-500/40 bg-red-500/10 text-red-200'
                  : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              }`}
            >
              {statusMsg.type === 'success' && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />}
              <span>{statusMsg.text}</span>
            </div>
          )}

          <button
            type="submit"
            className="flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-red-500 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-red-400"
          >
            <FileDown className="h-4 w-4" />
            <span>{t('emergency.generatePdf')}</span>
          </button>
        </form>
      </div>
    </section>
  );
}
