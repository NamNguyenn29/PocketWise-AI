export type Receipt = {
  id: string;
  uid: string;
  merchantName: string | null;
  receiptDate: string | null; // YYYY-MM-DD
  currency: 'VND';
  subtotal: number | null;
  tax: number | null;
  discount: number | null;
  total: number;
  paymentMethod: string | null;
  rawOcrText: string;
  extractionStatus: 'draft' | 'confirmed' | 'rejected';
  confidence: number | null; // 0..1, if runtime provides calibrated confidence
  imageLocalPath?: string;
  imageStoragePath?: string;
  createdAt: string;
  updatedAt: string;
};

export type ReceiptExtractionItem = {
  name: string;
  quantity: number | null;
  unitPrice: number | null;
  totalPrice: number | null;
};

export type ReceiptExtraction = {
  merchantName: string | null;
  receiptDate: string | null;
  currency: 'VND';
  subtotal: number | null;
  tax: number | null;
  discount: number | null;
  total: number | null;
  paymentMethod: string | null;
  items: ReceiptExtractionItem[];
  suggestedCategoryId: string | null;
  uncertainties: string[];
};
