import { configureStore } from '@reduxjs/toolkit';
import receiptReducer, {
  scanAndExtractReceipt,
  confirmReceipt,
} from '../src/features/receipt-scan/receiptSlice';
import transactionReducer from '../src/features/transactions/transactionSlice';
import { QwenLlamaExtractor } from '../src/ai/extraction/qwenLlamaExtractor';
import { MockOcrService } from './testDoubles';
import { checkReceiptConsistency } from '../src/ai/extraction/consistencyChecker';
import { ReceiptExtractionSchema } from '../src/ai/extraction/extraction.schema';
import {
  setOcrService,
  setReceiptExtractor,
  setReceiptRepository,
} from '../src/data/repositories/receipt.factory';
import { setTransactionRepository } from '../src/data/repositories/finance.factory';
import { LocalReceiptRepository } from '../src/data/local/localReceipt.repository';
import { LocalTransactionRepository } from '../src/data/local/localTransaction.repository';

describe('Receipt AI Pipeline & Review UX (Phase 3 & 4)', () => {
  let ocrService: MockOcrService;
  let extractor: QwenLlamaExtractor;
  let receiptRepo: LocalReceiptRepository;
  let txRepo: LocalTransactionRepository;

  beforeEach(() => {
    ocrService = new MockOcrService();
    ocrService.setFixtureText(`
CỬA HÀNG HIGHLANDS COFFEE
Tầng 1, Keangnam Landmark 72, Hà Nội
Ngày: 12/11/2026 14:20

1. Trà sen vàng          55.000
2. Phin sữa đá           39.000

TỔNG TIỀN: 94.000
    `.trim());
    extractor = new QwenLlamaExtractor();
    receiptRepo = new LocalReceiptRepository(`@test/rcpt_${Date.now()}_${Math.random()}`);
    txRepo = new LocalTransactionRepository(`@test/rcpt_tx_${Date.now()}_${Math.random()}`);
    receiptRepo.clear();
    txRepo.clear();

    setOcrService(ocrService);
    setReceiptExtractor(extractor);
    setReceiptRepository(receiptRepo);
    setTransactionRepository(txRepo);
  });

  const createTestStore = () =>
    configureStore({
      reducer: {
        receipt: receiptReducer,
        transactions: transactionReducer,
      },
    });

  it('correctly parses Vietnamese receipt OCR text into validated extraction object', async () => {
    const ocrSample = `
CỬA HÀNG HIGHLANDS COFFEE
Tầng 1, Keangnam Landmark 72, Hà Nội
Ngày: 12/11/2026 14:20

1. Phin Sữa Đá Cỡ L     45.000
2. Bánh chuối nướng     29.000

TỔNG CỘNG: 74.000
Thanh toán: Tiền mặt
Cảm ơn quý khách!
    `.trim();

    const result = await extractor.extract({
      ocrText: ocrSample,
      locale: 'vi-VN',
      currency: 'VND',
    });

    expect(result.merchantName).toBe('Highlands Coffee');
    expect(result.receiptDate).toBe('2026-11-12');
    expect(result.total).toBe(74000);
    expect(result.currency).toBe('VND');
    expect(result.items).toHaveLength(2);
    expect(result.items[0].name).toContain('Phin Sữa Đá Cỡ L');
    expect(result.items[0].totalPrice).toBe(45000);
  });

  it('correctly handles FamilyMart receipt with discount: 65k subtotal, 2k discount -> 63k total', async () => {
    const familyMartOcr = `
FamilyMart
Quận 10, TP.HCM
HÓA ĐƠN BÁN HÀNG
Số HD: 20211101806qXxoSF6kk
Tên hàng SL. Đơn giá Thành tiền
1 T2. CƠM NGHÊU & THỊ 2 30,000 60,000
Giảm giá: 2,000
2 T2. Aquafina 500ml 1 5,000 5,000
Tổng số/Tổng cộng: 3 65,000
Tổng chiết khấu: -2,000
Tổng tiền phải trả: 63,000
Khách trả: 63,000
ZaloPay
01/11/2021 - Giờ: 15:07
    `.trim();

    const result = await extractor.extract({
      ocrText: familyMartOcr,
      locale: 'vi-VN',
      currency: 'VND',
    });

    expect(result.merchantName).toBe('FamilyMart');
    expect(result.receiptDate).toBe('2021-11-01');
    expect(result.subtotal).toBe(65000);
    expect(result.discount).toBe(2000);
    expect(result.total).toBe(63000); // Net payable after discount!
    expect(result.suggestedCategoryId).toBe('cat_food');
    expect(result.items).toHaveLength(2);
    expect(result.items[0].name).toBe('T2. CƠM NGHÊU & THỊ');
    expect(result.items[0].quantity).toBe(2);
    expect(result.items[0].totalPrice).toBe(60000);
    expect(result.items[1].name).toBe('T2. Aquafina 500ml');
    expect(result.items[1].quantity).toBe(1);
    expect(result.items[1].totalPrice).toBe(5000);

    const report = checkReceiptConsistency(result);
    expect(report.isValid).toBe(true);
    expect(report.totalMismatch).toBe(false);
  });

  it('correctly filters noise lines and extracts dishes from restaurant receipts', async () => {
    const restaurantOcr = `
(Lâu 79K & Trái Cây Châmn Muối
Đ/c: 123 Đường ABC
Bàn: 05 - Khu: A
Giờ vào: 19:30
Gib ra: 2.041
Số HD: 80.307
Tên món    SL   Đơn giá    Thành tiền
Lẩu thái hải sản   1   142,000    142,000
Bò cuộn nấm        1   138,000    138,000
142,000
000
Trà đào cam sả     1    45,000     45,000
Khoai tây chiên    1    42,000     42,000
Bia Sài Gòn        2    24,000     48,000
Nước ngọt          2    19,000     38,000
Tổng thanh toán:                  453,000
Tiền mặt:                         500,000
    `.trim();

    const result = await extractor.extract({
      ocrText: restaurantOcr,
      locale: 'vi-VN',
      currency: 'VND',
    });

    expect(result.total).toBe(453000);
    // Ensure noise lines like "Gib ra: 2.041", "Số HD: 80.307", "142,000", "000" are NOT items
    expect(result.items.some((i) => i.name.includes('Gib ra'))).toBe(false);
    expect(result.items.some((i) => i.name.includes('Số HD'))).toBe(false);
    expect(result.items.some((i) => /^\d+$/.test(i.name.replace(/[.,]/g, '')))).toBe(false);

    // Verify legitimate items are present
    expect(result.items.some((i) => i.name.includes('Lẩu thái'))).toBe(true);
    expect(result.items.some((i) => i.name.includes('Bò cuộn nấm'))).toBe(true);
    expect(result.items.some((i) => i.name.includes('Trà đào'))).toBe(true);
  });

  it('rejects malformed extraction payloads with Zod schema validation', () => {
    // Negative total
    expect(() =>
      ReceiptExtractionSchema.parse({
        merchantName: 'Store',
        receiptDate: '2026-11-14',
        currency: 'VND',
        subtotal: null,
        tax: null,
        discount: null,
        total: -50000, // Invalid: must be non-negative
        paymentMethod: null,
        items: [],
        suggestedCategoryId: null,
        uncertainties: [],
      })
    ).toThrow();

    // Invalid date format (not YYYY-MM-DD)
    expect(() =>
      ReceiptExtractionSchema.parse({
        merchantName: 'Store',
        receiptDate: '14/11/2026', // Invalid regex
        currency: 'VND',
        subtotal: null,
        tax: null,
        discount: null,
        total: 50000,
        paymentMethod: null,
        items: [],
        suggestedCategoryId: null,
        uncertainties: [],
      })
    ).toThrow();
  });

  it('flags consistency warnings when total does not match items sum', () => {
    const extraction = {
      merchantName: 'Test Store',
      receiptDate: '2026-11-14',
      currency: 'VND' as const,
      subtotal: null,
      tax: null,
      discount: null,
      total: 100000, // Mismatch: 100k != 30k + 20k
      paymentMethod: null,
      items: [
        { name: 'Item A', quantity: 1, unitPrice: 30000, totalPrice: 30000 },
        { name: 'Item B', quantity: 1, unitPrice: 20000, totalPrice: 20000 },
      ],
      suggestedCategoryId: 'cat_food',
      uncertainties: [],
    };

    const report = checkReceiptConsistency(extraction);
    expect(report.isValid).toBe(false);
    expect(report.totalMismatch).toBe(true);
    expect(report.warnings.length).toBeGreaterThan(0);
  });

  it('accounts for VAT tax and discount accurately in consistency check', () => {
    const extractionWithTax = {
      merchantName: 'WinMart',
      receiptDate: '2026-11-14',
      currency: 'VND' as const,
      subtotal: 100000,
      tax: 8000,
      discount: 5000,
      total: 103000, // 100k - 5k + 8k = 103k
      paymentMethod: 'Tiền mặt',
      items: [
        { name: 'Item A', quantity: 1, unitPrice: 60000, totalPrice: 60000 },
        { name: 'Item B', quantity: 1, unitPrice: 40000, totalPrice: 40000 },
      ],
      suggestedCategoryId: 'cat_food',
      uncertainties: [],
    };

    const report = checkReceiptConsistency(extractionWithTax);
    expect(report.totalMismatch).toBe(false);
    expect(report.isValid).toBe(true);
  });

  it('completes scan-to-draft flow without creating a confirmed transaction', async () => {
    const store = createTestStore();
    await store.dispatch(
      scanAndExtractReceipt({ uid: 'user_123', imageUri: 'file:///photo.jpg' })
    );

    const receiptState = store.getState().receipt;
    expect(receiptState.activeDraft).not.toBeNull();
    expect(receiptState.activeDraft?.extractionStatus).toBe('draft');
    expect(receiptState.activeDraft?.total).toBe(94000);

    // CRITICAL MANDATORY RULE: No transaction must be created automatically!
    const txs = await txRepo.getTransactions('user_123');
    expect(txs).toHaveLength(0);
  });

  it('creates confirmed transaction ONLY after explicit user confirmation', async () => {
    const store = createTestStore();
    await store.dispatch(
      scanAndExtractReceipt({ uid: 'user_123', imageUri: 'file:///photo.jpg' })
    );

    const draft = store.getState().receipt.activeDraft!;

    // User reviews and confirms
    await store.dispatch(
      confirmReceipt({
        uid: 'user_123',
        receiptId: draft.id,
        confirmedMerchant: 'WinMart Ba Đình',
        confirmedDate: '2026-11-14',
        confirmedTotal: 68000,
        confirmedCategoryId: 'cat_food',
        confirmedNote: 'Mua đồ ăn sáng',
      })
    );

    // Verify receipt status in repository is now 'confirmed'
    const updatedDraft = await receiptRepo.getReceiptById('user_123', draft.id);
    expect(updatedDraft?.extractionStatus).toBe('confirmed');

    // Exactly one confirmed transaction created
    const txs = await txRepo.getTransactions('user_123');
    expect(txs).toHaveLength(1);
    expect(txs[0].source).toBe('receipt');
    expect(txs[0].merchantName).toBe('WinMart Ba Đình');
    expect(txs[0].amount).toBe(68000);
    expect(txs[0].receiptId).toBe(draft.id);
  });
});
