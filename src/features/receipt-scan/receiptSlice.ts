import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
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
import { getSyncQueue, getRemoteDatabase } from '../../data/repositories/sync.factory';
import { triggerSync } from '../sync/syncSlice';
import { upsertTransactionLocal } from '../transactions/transactionSlice';
import { addRealNotification } from '../notifications/notificationSlice';
import { formatVND } from '../../shared/utils/currency';
import { normalizeCategoryId } from '../../domain/constants/categories';

export type ReceiptScanState = {
  items: Receipt[];
  isLoadingHistory: boolean;
  activeDraft: Receipt | null;
  activeExtraction: ValidatedReceiptExtraction | null;
  consistencyReport: ConsistencyReport | null;
  isProcessing: boolean;
  error: string | null;
};

const initialState: ReceiptScanState = {
  items: [],
  isLoadingHistory: false,
  activeDraft: null,
  activeExtraction: null,
  consistencyReport: null,
  isProcessing: false,
  error: null,
};

export const loadReceipts = createAsyncThunk(
  'receipt/loadHistory',
  async (uid: string, { rejectWithValue }) => {
    try {
      const repo = getReceiptRepository();
      let list = await repo.getReceipts(uid);
      const localMap = new Map(list.map((r) => [r.id, r]));

      try {
        const remoteDb = getRemoteDatabase();
        const remoteMap = await remoteDb.get<Record<string, Receipt>>(`/users/${uid}/receipts`);
        if (remoteMap) {
          let changed = false;
          for (const rcpt of Object.values(remoteMap)) {
            if (rcpt && rcpt.id) {
              const localRcpt = localMap.get(rcpt.id);
              const remoteUpdated = rcpt.updatedAt || rcpt.createdAt || '';
              const localUpdated = localRcpt?.updatedAt || localRcpt?.createdAt || '';
              if (!localRcpt || remoteUpdated >= localUpdated) {
                await repo.saveReceipt({ ...rcpt, uid });
                changed = true;
              }
            }
          }
          if (changed) {
            list = await repo.getReceipts(uid);
          }
        }
      } catch {
        // Offline-first fallback
      }

      return list;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Không tải được lịch sử hóa đơn.';
      return rejectWithValue(message);
    }
  }
);

export const scanAndExtractReceipt = createAsyncThunk(
  'receipt/scanAndExtract',
  async (
    { uid, imageUri }: { uid: string; imageUri: string },
    { rejectWithValue }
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
        confidence: null,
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

      const now = new Date().toISOString();
      const normalizedCategoryId = normalizeCategoryId(confirmedCategoryId);

      // 1. Update receipt status to confirmed
      const confirmedReceipt: Receipt = {
        ...draft,
        merchantName: confirmedMerchant,
        receiptDate: confirmedDate,
        total: confirmedTotal,
        extractionStatus: 'confirmed',
        updatedAt: now,
      };
      await receiptRepo.saveReceipt(confirmedReceipt);

      // 2. Create Confirmed Transaction (single source of truth, no duplicate write)
      const transactionRepo = getTransactionRepository();
      const newTransaction: Transaction = {
        id: `tx_rcpt_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        uid,
        receiptId: confirmedReceipt.id,
        type: 'expense',
        merchantName: confirmedMerchant,
        categoryId: normalizedCategoryId,
        amount: confirmedTotal,
        transactionDate: confirmedDate,
        note: confirmedNote,
        source: 'receipt',
        createdAt: now,
        updatedAt: now,
      };
      await transactionRepo.saveTransaction(newTransaction);
      dispatch(upsertTransactionLocal(newTransaction));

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
            timestamp: now,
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
    clearReceipts: (state) => {
      state.items = [];
      state.isLoadingHistory = false;
      state.activeDraft = null;
      state.activeExtraction = null;
      state.consistencyReport = null;
      state.isProcessing = false;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(loadReceipts.pending, (state) => {
      state.isLoadingHistory = true;
    });
    builder.addCase(loadReceipts.fulfilled, (state, action: PayloadAction<Receipt[]>) => {
      state.isLoadingHistory = false;
      state.items = action.payload;
    });
    builder.addCase(loadReceipts.rejected, (state) => {
      state.isLoadingHistory = false;
    });

    builder.addCase(scanAndExtractReceipt.pending, (state) => {
      state.isProcessing = true;
      state.error = null;
    });
    builder.addCase(scanAndExtractReceipt.fulfilled, (state, action) => {
      state.isProcessing = false;
      state.activeDraft = action.payload.receipt;
      state.activeExtraction = action.payload.extraction;
      state.consistencyReport = action.payload.consistency;
      state.items = [
        action.payload.receipt,
        ...state.items.filter((r) => r.id !== action.payload.receipt.id),
      ];
      state.error = null;
    });
    builder.addCase(scanAndExtractReceipt.rejected, (state, action) => {
      state.isProcessing = false;
      state.error = action.payload as string;
    });

    builder.addCase(confirmReceipt.fulfilled, (state, action) => {
      state.activeDraft = null;
      state.activeExtraction = null;
      state.consistencyReport = null;
      const idx = state.items.findIndex((r) => r.id === action.payload.receipt.id);
      if (idx >= 0) {
        state.items[idx] = action.payload.receipt;
      } else {
        state.items.unshift(action.payload.receipt);
      }
    });
  },
});

export const { clearActiveDraft, clearReceipts } = receiptSlice.actions;

export default receiptSlice.reducer;
