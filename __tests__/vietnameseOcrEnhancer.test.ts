import { VietnameseOcrEnhancer } from '../src/ai/ocr/vietnameseOcrEnhancer';
import { RuleBasedExtractor } from '../src/ai/extraction/ruleBasedExtractor';

describe('VietnameseOcrEnhancer (Vietnamese Receipt OCR Enhancement)', () => {
  it('corrects common thermal OCR corruptions in restaurant receipts', () => {
    const rawOcr = `
(Lâu 79K & Trái Cây Châmn Muối
Gib vào: 20:01
Gib ra: 20:41
Số HD: 80.307
Thanh tien: 385,000
Tien mat: 400,000
Tien thua: 15,000
Cam on quy khach
    `.trim();

    const enhanced = VietnameseOcrEnhancer.enhance(rawOcr);

    expect(enhanced).toContain('Lẩu 79K');
    expect(enhanced).toContain('Chấm Muối');
    expect(enhanced).toContain('Giờ vào:');
    expect(enhanced).toContain('Giờ ra:');
    expect(enhanced).toContain('Số HĐ:');
    expect(enhanced).toContain('Thành tiền:');
    expect(enhanced).toContain('Tiền mặt:');
    expect(enhanced).toContain('Tiền thừa:');
    expect(enhanced).toContain('Cảm ơn');
  });

  it('cleans merchant names with leading brackets and OCR typos', () => {
    const cleaned = VietnameseOcrEnhancer.cleanMerchantName('(Lâu 79K & Trái Cây Châmn Muối)');
    expect(cleaned).toBe('Lẩu 79K & Trái Cây Chấm Muối');
  });

  it('accurately detects metadata lines that should not be parsed as items', () => {
    expect(VietnameseOcrEnhancer.isMetadataLine('Giờ ra: 20:41')).toBe(true);
    expect(VietnameseOcrEnhancer.isMetadataLine('Gib ra: 20:41')).toBe(true);
    expect(VietnameseOcrEnhancer.isMetadataLine('Số HĐ: 80.307')).toBe(true);
    expect(VietnameseOcrEnhancer.isMetadataLine('Bàn: 05')).toBe(true);
    expect(VietnameseOcrEnhancer.isMetadataLine('Thu ngân: NV01')).toBe(true);
    expect(VietnameseOcrEnhancer.isMetadataLine('Ngày 12/11/2026')).toBe(true);
    expect(VietnameseOcrEnhancer.isMetadataLine('Lẩu Thái Tomyum 142.000')).toBe(false);
  });

  it('rejects pure numbers or noise as item names', () => {
    expect(VietnameseOcrEnhancer.isValidItemName('142,000')).toBe(false);
    expect(VietnameseOcrEnhancer.isValidItemName('000')).toBe(false);
    expect(VietnameseOcrEnhancer.isValidItemName('80.307')).toBe(false);
    expect(VietnameseOcrEnhancer.isValidItemName('---')).toBe(false);
    expect(VietnameseOcrEnhancer.isValidItemName('Lẩu Thái Hải Sản')).toBe(true);
    expect(VietnameseOcrEnhancer.isValidItemName('Bò Mỹ cuộn nấm')).toBe(true);
    expect(VietnameseOcrEnhancer.isValidItemName('Trái cây chấm muối')).toBe(true);
  });

  it('extracts correct items and cleans merchant name in full rule-based extraction', async () => {
    const extractor = new RuleBasedExtractor();
    const thermalReceiptOcr = `
(Lâu 79K & Trái Cây Châmn Muối
Địa chỉ: 123 Nguyễn Tri Phương, Q10
Ngày: 25/10/2026
Gib ra: 20:41
Số HD: 80.307
Tên món   SL   Đơn giá   Thành tiền
Lẩu 79K thập cẩm    1   79,000    79,000
Bò Mỹ cuộn nấm      2   45,000    90,000
Trái cây chấm muối  1   45,000    45,000
Nước ngọt Coca      2   15,000    30,000
Tổng cộng: 244,000
Tiền mặt: 250,000
Tiền thừa: 6,000
Cảm ơn quý khách!
    `.trim();

    const extraction = await extractor.extract({
      ocrText: thermalReceiptOcr,
      locale: 'vi-VN',
      currency: 'VND',
    });

    expect(extraction.merchantName).toBe('Lẩu 79K & Trái Cây Chấm Muối');
    expect(extraction.receiptDate).toBe('2026-10-25');
    expect(extraction.total).toBe(244000);
    expect(extraction.items.length).toBe(4);

    // Metadata lines must NOT be items
    const itemNames = extraction.items.map((i) => i.name);
    expect(itemNames).not.toContain('Gib ra:');
    expect(itemNames).not.toContain('Giờ ra:');
    expect(itemNames).not.toContain('Số HD:');
    expect(itemNames).not.toContain('142,000');
    expect(itemNames).not.toContain('000');

    // Real dishes are extracted
    expect(itemNames).toContain('Lẩu 79K thập cẩm');
    expect(itemNames).toContain('Bò Mỹ cuộn nấm');
  });
});
