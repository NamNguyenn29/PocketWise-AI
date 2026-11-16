import { ValidatedReceiptExtraction } from './extraction.schema';

export type ReceiptExtractionRequest = {
  ocrText: string;
  locale: string;
  currency: 'VND';
};

export interface IReceiptExtractor {
  extract(request: ReceiptExtractionRequest): Promise<ValidatedReceiptExtraction>;
  isAvailable(): Promise<boolean>;
  getModelInfo(): Promise<{ name: string; version: string } | null>;
}
