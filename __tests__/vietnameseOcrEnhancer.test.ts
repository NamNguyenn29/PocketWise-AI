import { VietnameseOcrEnhancer } from '../src/ai/ocr/vietnameseOcrEnhancer';
import { QwenLlamaExtractor } from '../src/ai/extraction/qwenLlamaExtractor';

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

  it('extracts correct items and cleans merchant name in full AI-based extraction', async () => {
    const extractor = new QwenLlamaExtractor();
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

  it('reconstructs multi-column thermal receipt layout from separate left-right OCR blocks', () => {
    // Simulating ML Kit delivering all dish names first, then all prices second
    const columnarLines = [
      // Left column: Dish names
      { text: 'Lẩu thái thập cẩm', boundingBox: { x: 30, y: 150, width: 140, height: 24 } },
      { text: 'Bò Mỹ cuộn nấm', boundingBox: { x: 30, y: 185, width: 120, height: 24 } },
      { text: 'Trái cây chấm muối', boundingBox: { x: 30, y: 220, width: 150, height: 24 } },
      // Right column: Quantities & Prices
      { text: '1   142,000', boundingBox: { x: 260, y: 151, width: 80, height: 24 } },
      { text: '1   138,000', boundingBox: { x: 260, y: 186, width: 80, height: 24 } },
      { text: '1   45,000', boundingBox: { x: 260, y: 221, width: 80, height: 24 } },
    ];

    const reconstructed = VietnameseOcrEnhancer.reconstructColumnarLayout(columnarLines);
    const rows = reconstructed.split('\n');

    expect(rows).toHaveLength(3);
    expect(rows[0]).toBe('Lẩu thái thập cẩm   1   142,000');
    expect(rows[1]).toBe('Bò Mỹ cuộn nấm   1   138,000');
    expect(rows[2]).toBe('Trái cây chấm muối   1   45,000');
  });

  it('restores garbled Vietnamese store names and aligns skewed camera receipt columns', () => {
    expect(VietnameseOcrEnhancer.cleanMerchantName('GIA DWNGRP4Ụ KIEN THU KIESS')).toBe('Gia Dụng & Phụ Kiện');
    expect(VietnameseOcrEnhancer.isMetadataLine('0909 123 456')).toBe(true);
    expect(VietnameseOcrEnhancer.isMetadataLine('1900 6363')).toBe(true);

    // Simulating camera tilted by ~8 degrees where right column Y is shifted by +12px
    const skewedLines = [
      { text: 'Bánh mì thịt nướng', boundingBox: { x: 25, y: 100, width: 130, height: 24 } },
      { text: 'Cà phê sữa đá', boundingBox: { x: 25, y: 145, width: 110, height: 24 } },
      { text: '35,000', boundingBox: { x: 280, y: 112, width: 65, height: 24 } },
      { text: '29,000', boundingBox: { x: 280, y: 157, width: 65, height: 24 } },
    ];

    const rows = VietnameseOcrEnhancer.reconstructColumnarLayout(skewedLines).split('\n');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toBe('Bánh mì thịt nướng   35,000');
    expect(rows[1]).toBe('Cà phê sữa đá   29,000');
  });

  it('correctly extracts single-item receipts, ignores cash tendered > total, and parses diverse Vietnamese date formats', async () => {
    const extractor = new QwenLlamaExtractor();

    // Case 1: Single item receipt where item price === total, plus cash tendered (500.000) and change (411.000)
    // and broken OCR spacing in numbers ("89. 000") + dot date ("26.11.2026")
    const singleItemReceipt = `
HIGHLANDS COFFEE
Ngày: 26.11.2026
1. Combo Trà Sen Vàng: 89. 000đ
Tổng thanh toán: 89. 000đ
Khách đưa: 500.000
Tiền thừa: 411.000
    `.trim();

    const res1 = await extractor.extract({
      ocrText: singleItemReceipt,
      locale: 'vi-VN',
      currency: 'VND',
    });

    expect(res1.merchantName).toBe('Highlands Coffee');
    expect(res1.receiptDate).toBe('2026-11-26');
    expect(res1.total).toBe(89000); // Must NOT pick 500000 (cash tendered)
    expect(res1.items).toHaveLength(1);
    expect(res1.items[0].name).toContain('Combo Trà Sen Vàng');
    expect(res1.items[0].totalPrice).toBe(89000);

    // Case 2: Vietnamese textual date ("Ngày 15 tháng 10 năm 2026") & "2 x 45.000" quantity syntax
    const textualDateReceipt = `
PHÚC LONG COFFEE & TEA
Ngày 15 tháng 10 năm 2026
Trà sữa Phúc Long   2 x 45.000   90.000
Bánh Croissant bơ   1 x 35.000   35.000
Khách trả: 200.000
Tiền thối: 75.000
    `.trim();

    const res2 = await extractor.extract({
      ocrText: textualDateReceipt,
      locale: 'vi-VN',
      currency: 'VND',
    });

    expect(res2.merchantName).toBe('Phúc Long');
    expect(res2.receiptDate).toBe('2026-10-15');
    // Total is reconciled from itemSum (90k + 35k = 125k), ignoring Khách trả 200k
    expect(res2.total).toBe(125000);
    expect(res2.items).toHaveLength(2);
    expect(res2.items[0].quantity).toBe(2);
    expect(res2.items[0].unitPrice).toBe(45000);
    expect(res2.items[0].totalPrice).toBe(90000);
  });

  it('accurately extracts total when label and amount are split onto separate lines, or formatted with spaces/.00, and ignores invoice/date numbers', async () => {
    const extractor = new QwenLlamaExtractor();

    // Case 1: Multi-line split total ("Tổng thanh toán:" on one line, "385 000.00" on the next line)
    // plus misleading invoice ID "80.307" and date "2026"
    const splitLineReceipt = `
THE COFFEE HOUSE
Số HĐ: 80.307
Ngày: 26/11/2026 18:45
Trà Đào Cam Sả   1   55 000.00
Bánh Mì Việt Nam 2   110 000.00
Cà Phê Sữa Đá    4   220 000.00
T0ng thanh t0an:
385 000.00
Tiền khách đưa:
500 000.00
Tiền thừa:
115 000.00
    `.trim();

    const resSplit = await extractor.extract({
      ocrText: splitLineReceipt,
      locale: 'vi-VN',
      currency: 'VND',
    });

    expect(resSplit.merchantName).toBe('The Coffee House');
    expect(resSplit.receiptDate).toBe('2026-11-26');
    expect(resSplit.total).toBe(385000);

    // Case 2: Million-VND receipt with space gaps around dots ("1 . 250 . 000đ")
    const millionReceipt = `
SIÊU THỊ CO.OPMART
Ngày: 20/11/2026
Thực thu: 1 . 250 . 000đ
Khách đưa: 1 . 500 . 000đ
Tiền thối: 250 . 000đ
    `.trim();

    const resMillion = await extractor.extract({
      ocrText: millionReceipt,
      locale: 'vi-VN',
      currency: 'VND',
    });

    expect(resMillion.merchantName).toBe('Co.opmart');
    expect(resMillion.total).toBe(1250000);
  });
});
