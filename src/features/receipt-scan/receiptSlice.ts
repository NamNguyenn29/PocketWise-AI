import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { Receipt } from '../../domain/entities/receipt';
import { Transaction } from '../../domain/entities/transaction';
import { ValidatedReceiptExtraction } from '../../ai/extraction/extraction.schema';
import { ConsistencyReport, checkReceiptConsistency } from '../../ai/extraction/consistencyChecker';
import {
  getOcrService,
  getReceiptExtractor,
  getReceiptRepository,
} from '../../data/repositories/receipt.factory';
import { getTransactionRepository } from '../../data/repositories/finance.factory';
import { getSyncQueue } from '../../data/repositories/sync.factory';
import { triggerSync } from '../sync/syncSlice';
import { addRealNotification } from '../notifications/notificationSlice';
import { formatVND } from '../../shared/utils/currency';

export type ReceiptScanState = {
  activeDraft: Receipt | null;
  activeExtraction: ValidatedReceiptExtraction | null;
  consistencyReport: ConsistencyReport | null;
  isProcessing: boolean;
  error: string | null;
};

const initialState: ReceiptScanState = {
  activeDraft: null,
  activeExtraction: null,
  consistencyReport: null,
  isProcessing: false,
  error: null,
};

export const scanAndExtractReceipt = createAsyncThunk(
  'receipt/scanAndExtract',
  async (
    { uid, imageUri }: { uid: string; imageUri: string },
    { dispatch, rejectWithValue }
  ) => {
    try {
      // 1. OCR Recognition
      const ocrService = getOcrService();
      const ocrResult = await ocrService.recognize(imageUri);

      if (!ocrResult.text || ocrResult.text.trim().length === 0) {
        throw new Error('Không nhận diện được nội dung chữ trên ảnh hóa đơn.');
      }

      // 2. Extraction
      const extractor = getReceiptExtractor();
      const extraction = await extractor.extract({
        ocrText: ocrResult.text,
        locale: 'vi-VN',
        currency: 'VND',
      });

      // 3. Consistency check
      const consistency = checkReceiptConsistency(extraction);

      // 4. Create Draft Receipt Entity
      const draftReceipt: Receipt = {
        id: `rcpt_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        uid,
        merchantName: extraction.merchantName,
        receiptDate: extraction.receiptDate,
        currency: 'VND',
        subtotal: extraction.subtotal,
        tax: extraction.tax,
        discount: extraction.discount,
        total: extraction.total || 0,
        paymentMethod: extraction.paymentMethod,
        rawOcrText: ocrResult.text,
        extractionStatus: 'draft',
        confidence: null, // calibrated confidence not fabricated
        imageLocalPath: imageUri,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const receiptRepo = getReceiptRepository();
      await receiptRepo.saveReceipt(draftReceipt);

      return {
        receipt: draftReceipt,
        extraction,
        consistency,
      };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Lỗi xử lý hóa đơn.';
      return rejectWithValue(message);
    }
  }
);

export const confirmReceipt = createAsyncThunk(
  'receipt/confirm',
  async (
    {
      uid,
      receiptId,
      confirmedMerchant,
      confirmedDate,
      confirmedTotal,
      confirmedCategoryId,
      confirmedNote,
    }: {
      uid: string;
      receiptId: string;
      confirmedMerchant: string;
      confirmedDate: string;
      confirmedTotal: number;
      confirmedCategoryId: string;
      confirmedNote?: string;
    },
    { dispatch, rejectWithValue }
  ) => {
    try {
      const receiptRepo = getReceiptRepository();
      const draft = await receiptRepo.getReceiptById(uid, receiptId);

      if (!draft) {
        throw new Error('Không tìm thấy bản nháp hóa đơn.');
      }

      // 1. Update receipt status to confirmed
      const confirmedReceipt: Receipt = {
        ...draft,
        merchantName: confirmedMerchant,
        receiptDate: confirmedDate,
        total: confirmedTotal,
        extractionStatus: 'confirmed',
        updatedAt: new Date().toISOString(),
      };
      await receiptRepo.saveReceipt(confirmedReceipt);

      // 2. Create Confirmed Transaction
      const transactionRepo = getTransactionRepository();
      const newTransaction: Transaction = {
        id: `tx_rcpt_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        uid,
        receiptId: confirmedReceipt.id,
        type: 'expense',
        merchantName: confirmedMerchant,
        categoryId: confirmedCategoryId,
        amount: confirmedTotal,
        transactionDate: confirmedDate,
        note: confirmedNote,
        source: 'receipt',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      await transactionRepo.saveTransaction(newTransaction);

      // 3. Enqueue both records to SyncQueue and trigger sync to Firebase RTDB
      try {
        const syncQueue = getSyncQueue();
        await syncQueue.enqueue({
          uid,
          entityType: 'receipt',
          entityId: confirmedReceipt.id,
          action: 'upsert',
          payload: confirmedReceipt,
        });
        await syncQueue.enqueue({
          uid,
          entityType: 'transaction',
          entityId: newTransaction.id,
          action: 'upsert',
          payload: newTransaction,
        });
        dispatch(triggerSync(uid));
      } catch (syncErr) {
        console.warn('Sync enqueue failed (offline):', syncErr);
      }

      // 4. Emit real notification
      try {
        dispatch(
          addRealNotification({
            id: `notif_rcpt_${confirmedReceipt.id}`,
            uid,
            type: 'receipt_scanned',
            title: 'Hóa đơn đã được ghi nhận',
            message: `Hóa đơn "${confirmedMerchant}" trị giá ${formatVND(confirmedTotal)} đã được xác nhận vào lịch sử chi tiêu.`,
            timestamp: new Date().toISOString(),
            isRead: false,
            relatedId: newTransaction.id,
          })
        );
      } catch {
        // Notification emission failure should not block confirmation
      }

      return {
        receipt: confirmedReceipt,
        transaction: newTransaction,
      };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Xác nhận hóa đơn thất bại.';
      return rejectWithValue(message);
    }
  }
);

export const receiptSlice = createSlice({
  name: 'receipt',
  initialState,
  reducers: {
    clearActiveDraft: (state) => {
      state.activeDraft = null;
      state.activeExtraction = null;
      state.consistencyReport = null;
      state.isProcessing = false;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    // scan
    builder.addCase(scanAndExtractReceipt.pending, (state) => {
      state.isProcessing = true;
      state.error = null;
    });
    builder.addCase(scanAndExtractReceipt.fulfilled, (state, action) => {
      state.isProcessing = false;
      state.activeDraft = action.payload.receipt;
      state.activeExtraction = action.payload.extraction;
      state.consistencyReport = action.payload.consistency;
      state.error = null;
    });
    builder.addCase(scanAndExtractReceipt.rejected, (state, action) => {
      state.isProcessing = false;
      state.error = action.payload as string;
    });

    // confirm
    builder.addCase(confirmReceipt.fulfilled, (state) => {
      state.activeDraft = null;
      state.activeExtraction = null;
      state.consistencyReport = null;
    });
  },
});

export const { clearActiveDraft } = receiptSlice.actions;

export default receiptSlice.reducer;
