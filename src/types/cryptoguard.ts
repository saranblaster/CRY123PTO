export type ModuleId = 'scanner' | 'tracker' | 'precautions' | 'assistant' | 'emergency';

export type RiskLevel = 'neutral' | 'safe' | 'suspicious' | 'critical';

export type LanguageCode = 'en' | 'ta' | 'hi' | 'te';

export type DataProvenance = 'SIMULATED_DEMO' | 'LIVE_ONCHAIN' | 'HYBRID_ANALYSIS';

export interface FormalCriterion {
  id: string;
  label: string;
  detail: string;
  weight: number;
  triggered: boolean;
  severity: 'pass' | 'warning' | 'critical';
}

export interface InvestigationRecord {
  recordId: string;
  investigatedAt: string;
  analystNote: string;
  sourceFeed: string;
  evidenceHash: string;
}

export interface ScanResult {
  target: string;
  targetType: 'wallet' | 'url' | 'message' | 'tx_hash';
  riskLevel: RiskLevel;
  riskScore: number; // 0 (safe) to 100 (critical)
  provenance: DataProvenance;
  summaryHeadline: string;
  formalVerdict: string;
  criteria: FormalCriterion[];
  methodologySteps: string[];
  investigationRecord?: InvestigationRecord;
  liveOnChain?: {
    network: string;
    ethBalance: string;
    txCount: number;
    queriedAt: string;
    rpcEndpoint: string;
  };
  goPlus?: {
    checked: boolean;
    flagged: boolean;
    flags: string[];
    dataSource?: string;
  };
}

export interface GraphWalletNode {
  id: string;
  address: string;
  label: string;
  role: 'source' | 'intermediary' | 'mixer' | 'exchange' | 'victim' | 'phishing_contract';
  riskLevel: RiskLevel;
  balanceLabel: string;
  txCount: number;
  ageLabel: string;
  position: [number, number, number];
  provenance: DataProvenance;
  history: {
    txHash: string;
    direction: 'IN' | 'OUT';
    counterparty: string;
    amount: string;
    timestamp: string;
    status: 'Confirmed' | 'Pending' | 'Flagged';
    note: string;
  }[];
}

export interface GraphTransactionEdge {
  id: string;
  fromId: string;
  toId: string;
  txHash: string;
  amount: string;
  timestamp: string;
  confirmationStatus: 'Confirmed (142 blocks)' | 'Confirmed (18 blocks)' | 'Pending Mempool' | 'Flagged Drain';
  riskLevel: RiskLevel;
  provenance: DataProvenance;
}

export interface TrackerGraphPayload {
  scenarioId: string;
  title: string;
  provenance: DataProvenance;
  disclaimer: string;
  nodes: GraphWalletNode[];
  edges: GraphTransactionEdge[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  detectedLanguage?: string;
  timestamp: string;
  isError?: boolean;
}

export interface FraudReportInput {
  victimName: string;
  contactPhone: string;
  contactEmail: string;
  compromisedWallet: string;
  scammerWallet: string;
  txHashes: string;
  network: string;
  amountLostCrypto: string;
  amountLostInr: string;
  incidentDate: string;
  scamCategory: string;
  description: string;
}
