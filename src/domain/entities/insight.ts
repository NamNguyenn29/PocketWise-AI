export type AIInsightEvidence = {
  metric: string;
  value: number | string;
  comparison?: number | string;
  period: string;
};

export type AIInsight = {
  id: string;
  month: string;
  kind: 'trend' | 'anomaly' | 'saving_tip' | 'budget_tip';
  title: string;
  explanation: string;
  evidence: AIInsightEvidence[];
  generatedAt: string;
  modelVersion?: string;
};
