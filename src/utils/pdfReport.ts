import { jsPDF } from 'jspdf';
import type { FraudReportInput, LanguageCode } from '../types/cryptoguard';

export interface PdfLocalizationOptions {
  language: LanguageCode;
  stepsTitle: string;
  steps: string[];
}

function hasNonAscii(text: string): boolean {
  return /[^\u0000-\u007F]/.test(text);
}

/**
 * Renders Unicode text (Tamil, Hindi, Telugu, or mixed scripts) onto an offscreen
 * high-DPI HTML5 canvas using the browser's loaded Noto Sans fonts, returning a PNG data URL
 * so jsPDF never produces garbled boxes for non-Latin scripts.
 */
function renderUnicodeBlockImage(
  lines: string[],
  options: { fontSizePx?: number; bold?: boolean; color?: string; maxWidthPx?: number } = {}
): { dataUrl: string; widthMm: number; heightMm: number } {
  const fontSize = options.fontSizePx ?? 24;
  const lineHeight = Math.round(fontSize * 1.48);
  const maxWidth = options.maxWidthPx ?? 1400;
  const fontFamily =
    '"Plus Jakarta Sans", "Noto Sans Tamil", "Noto Sans Devanagari", "Noto Sans Telugu", sans-serif';
  const fontSpec = `${options.bold ? '700' : '400'} ${fontSize}px ${fontFamily}`;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { dataUrl: '', widthMm: 178, heightMm: 10 };
  }

  ctx.font = fontSpec;
  const wrappedLines: string[] = [];

  for (const rawLine of lines) {
    const words = rawLine.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width > maxWidth - 20 && current) {
        wrappedLines.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }
    if (current) wrappedLines.push(current);
  }

  const paddingY = 12;
  canvas.width = maxWidth;
  canvas.height = Math.max(lineHeight + paddingY * 2, wrappedLines.length * lineHeight + paddingY * 2);

  const drawCtx = canvas.getContext('2d');
  if (!drawCtx) {
    return { dataUrl: '', widthMm: 178, heightMm: 10 };
  }

  drawCtx.clearRect(0, 0, canvas.width, canvas.height);
  drawCtx.font = fontSpec;
  drawCtx.fillStyle = options.color ?? '#1e293b';
  drawCtx.textBaseline = 'top';

  wrappedLines.forEach((line, idx) => {
    drawCtx.fillText(line, 4, paddingY + idx * lineHeight);
  });

  const widthMm = 178;
  const heightMm = (canvas.height / canvas.width) * widthMm;
  return {
    dataUrl: canvas.toDataURL('image/png'),
    widthMm,
    heightMm,
  };
}

export function generateFraudReportPdf(
  input: FraudReportInput,
  localization?: PdfLocalizationOptions
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const caseId = `CG360-${Date.now().toString(36).toUpperCase()}`;
  const generatedAt = new Date().toISOString();
  const lang = localization?.language ?? 'en';

  // Header band
  doc.setFillColor(10, 15, 28);
  doc.rect(0, 0, 210, 34, 'F');
  doc.setTextColor(6, 182, 212);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text('CRYPTOGUARD 360 — FRAUD EVIDENCE DOSSIER', 14, 15);

  doc.setTextColor(203, 213, 225);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Case Reference: ${caseId}  |  Lang: ${lang.toUpperCase()}  |  Generated: ${generatedAt}`, 14, 23);
  doc.text('Submission Dossier for National Cyber Crime Reporting Portal (cybercrime.gov.in) / Helpline 1930', 14, 29);

  let y = 44;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > 280) {
      doc.addPage();
      y = 20;
    }
  };

  const addSectionTitle = (title: string) => {
    ensureSpace(14);
    doc.setFillColor(241, 245, 249);
    doc.rect(14, y - 5, 182, 8.5, 'F');
    if (hasNonAscii(title)) {
      const img = renderUnicodeBlockImage([title], {
        fontSizePx: 26,
        bold: true,
        color: '#0f172a',
      });
      if (img.dataUrl) {
        doc.addImage(img.dataUrl, 'PNG', 15, y - 5.2, img.widthMm, Math.min(9, img.heightMm));
        y += 9;
        return;
      }
    }
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(title, 16, y);
    y += 8;
  };

  const addRow = (label: string, value: string) => {
    const safeVal = value?.trim() || 'Not Provided';
    ensureSpace(12);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`${label}:`, 16, y);

    if (hasNonAscii(safeVal)) {
      const img = renderUnicodeBlockImage([safeVal], {
        fontSizePx: 23,
        color: '#0f172a',
        maxWidthPx: 1020,
      });
      if (img.dataUrl) {
        const w = 124;
        const h = (img.heightMm / img.widthMm) * w;
        ensureSpace(h + 2);
        doc.addImage(img.dataUrl, 'PNG', 69, y - 4, w, h);
        y += Math.max(7, h + 1);
        return;
      }
    }

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    const wrapped = doc.splitTextToSize(safeVal, 124);
    doc.text(wrapped, 70, y);
    y += Math.max(6, wrapped.length * 5 + 1.5);
  };

  addSectionTitle('1. VICTIM & CONTACT DETAILS');
  addRow('Full Name', input.victimName || 'Anonymous / Withheld');
  addRow('Phone Number', input.contactPhone);
  addRow('Email Address', input.contactEmail);
  addRow('Incident Date & Time', input.incidentDate);
  addRow('Fraud Category', input.scamCategory);

  y += 3;
  addSectionTitle('2. BLOCKCHAIN FORENSIC IDENTIFIERS');
  addRow('Blockchain Network', input.network);
  addRow('Victim / Compromised Wallet', input.compromisedWallet);
  addRow('Scammer / Destination Wallet', input.scammerWallet);
  addRow('Transaction Hash(es)', input.txHashes);
  addRow('Amount Lost (Crypto)', input.amountLostCrypto);
  addRow('Estimated Loss (INR / USD)', input.amountLostInr);

  y += 3;
  addSectionTitle('3. INCIDENT SUMMARY & TIMELINE');
  const descText = input.description?.trim() || 'No additional narrative provided.';
  if (hasNonAscii(descText)) {
    const img = renderUnicodeBlockImage(descText.split('\n'), {
      fontSizePx: 23,
      color: '#0f172a',
    });
    if (img.dataUrl) {
      ensureSpace(img.heightMm + 6);
      doc.addImage(img.dataUrl, 'PNG', 16, y - 2, img.widthMm, img.heightMm);
      y += img.heightMm + 6;
    }
  } else {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    const descLines = doc.splitTextToSize(descText, 178);
    ensureSpace(descLines.length * 5 + 8);
    doc.text(descLines, 16, y);
    y += descLines.length * 5 + 8;
  }

  const defaultSteps = [
    'Step 1 (Call 1930 Immediately): Dial India National Cyber Helpline 1930 during the Golden Hour with bank/UPI reference numbers if INR on-ramps or off-ramps were involved.',
    'Step 2 (Register on cybercrime.gov.in): Visit https://cybercrime.gov.in -> Click "File a Complaint" -> Select "Report Other Cyber Crime" -> Choose category "Financial Fraud / Cryptocurrency".',
    'Step 3 (Upload Forensic Evidence): Attach this PDF dossier, exact transaction hashes (0x...), scammer wallet addresses, and Telegram/WhatsApp screenshots.',
    'Step 4 (Obtain NCRP Acknowledgement ID): Save the generated Acknowledgement Number and forward it with this dossier to the recipient exchange compliance desk to request an account freeze.',
    'Step 5 (Critical Security Notice): Confirmed blockchain transfers cannot be reversed; ignore anyone claiming they can hack back or recover funds for an upfront fee.',
  ];

  const stepsTitle = localization?.stepsTitle || '4. STEP-BY-STEP CYBERCRIME.GOV.IN & 1930 FILING INSTRUCTIONS';
  const steps = localization?.steps?.length ? localization.steps : defaultSteps;

  addSectionTitle(`4. ${stepsTitle}`);

  if (steps.some((line) => hasNonAscii(line))) {
    for (const step of steps) {
      const img = renderUnicodeBlockImage([step], {
        fontSizePx: 22,
        color: '#334155',
      });
      if (img.dataUrl) {
        ensureSpace(img.heightMm + 2);
        doc.addImage(img.dataUrl, 'PNG', 16, y - 2, img.widthMm, img.heightMm);
        y += img.heightMm + 1.5;
      }
    }
  } else {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);
    for (const line of steps) {
      const wrapped = doc.splitTextToSize(line, 178);
      ensureSpace(wrapped.length * 4.8 + 2);
      doc.text(wrapped, 16, y);
      y += wrapped.length * 4.8 + 1.8;
    }
  }

  doc.save(`CryptoGuard360_Fraud_Report_${caseId}.pdf`);
}
