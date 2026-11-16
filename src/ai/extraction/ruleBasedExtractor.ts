import { IReceiptExtractor, ReceiptExtractionRequest } from './extraction.interface';
import { ReceiptExtractionSchema, ValidatedReceiptExtraction, ValidatedReceiptItem } from './extraction.schema';
import { VietnameseOcrEnhancer } from '../ocr/vietnameseOcrEnhancer';

export class RuleBasedExtractor implements IReceiptExtractor {
  async isAvailable(): Promise<boolean> {
    return true;
  }

  async getModelInfo(): Promise<{ name: string; version: string } | null> {
    return { name: 'PocketWise-RuleBased-Heuristic', version: '1.2.0' };
  }

  async extract(request: ReceiptExtractionRequest): Promise<ValidatedReceiptExtraction> {
    const enhancedText = VietnameseOcrEnhancer.enhance(request.ocrText);
    const lines = enhancedText
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    const uncertainties: string[] = [];
    const textUpper = enhancedText.toUpperCase();

    // 1. Merchant Detection
    let merchantName: string | null = null;
    if (lines.length > 0) {
      if (textUpper.includes('FAMILYMART') || textUpper.includes('FAMILY MART')) merchantName = 'FamilyMart';
      else if (textUpper.includes('WINMART')) merchantName = 'WinMart';
      else if (textUpper.includes('CO.OP') || textUpper.includes('COOPMART')) merchantName = 'Co.opmart';
      else if (textUpper.includes('CIRCLE K')) merchantName = 'Circle K';
      else if (textUpper.includes('HIGHLANDS')) merchantName = 'Highlands Coffee';
      else if (textUpper.includes('PHUC LONG') || textUpper.includes('PHÚC LONG')) merchantName = 'Phúc Long';
      else if (textUpper.includes('GS25')) merchantName = 'GS25';
      else if (textUpper.includes('7-ELEVEN') || textUpper.includes('7 ELEVEN')) merchantName = '7-Eleven';
      else if (textUpper.includes('MINISTOP')) merchantName = 'Ministop';
      else if (textUpper.includes('LOTTE')) merchantName = 'Lotte Mart';
      else if (textUpper.includes('BACH HOA XANH') || textUpper.includes('BÁCH HÓA XANH')) merchantName = 'Bách Hóa Xanh';
      else if (textUpper.includes('SHOPEE')) merchantName = 'ShopeeFood';
      else if (textUpper.includes('GRAB')) merchantName = 'Grab';
      else {
        // Fallback: pick first clean non-numeric line that isn't a generic header or metadata
        merchantName =
          lines.find(
            (l) =>
              l.length > 3 &&
              !/^\d+$/.test(l) &&
              !VietnameseOcrEnhancer.isMetadataLine(l) &&
              !l.toLowerCase().includes('hóa đơn') &&
              !l.toLowerCase().includes('hoa don') &&
              !l.toLowerCase().includes('phiếu') &&
              !l.toLowerCase().includes('receipt')
          ) || null;
      }
    }
    if (merchantName) {
      merchantName = VietnameseOcrEnhancer.cleanMerchantName(merchantName);
    }
    if (!merchantName) {
      uncertainties.push('Không nhận diện rõ tên cửa hàng/đối tác.');
    }

    // 2. Date Detection (DD/MM/YYYY, DD-MM-YYYY, YYYY-MM-DD)
    let receiptDate: string | null = null;
    const dateRegex = /\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b/;
    const isoDateRegex = /\b(\d{4})[/-](\d{1,2})[/-](\d{1,2})\b/;

    const fullText = request.ocrText;
    const matchSlash = fullText.match(dateRegex);
    const matchIso = fullText.match(isoDateRegex);

    if (matchSlash) {
      const day = matchSlash[1].padStart(2, '0');
      const month = matchSlash[2].padStart(2, '0');
      const year = matchSlash[3];
      receiptDate = `${year}-${month}-${day}`;
    } else if (matchIso) {
      const year = matchIso[1];
      const month = matchIso[2].padStart(2, '0');
      const day = matchIso[3].padStart(2, '0');
      receiptDate = `${year}-${month}-${day}`;
    } else {
      uncertainties.push('Không nhận diện được ngày giao dịch trên hóa đơn.');
    }

    // 3. Amount and Total Detection (Hierarchy: Net Payable > Subtotal > Items Sum)
    let netPayable: number | null = null;
    let subtotal: number | null = null;
    let discount: number | null = null;

    for (const line of lines) {
      const lineLower = line.toLowerCase();

      // Check discount/chiết khấu lines
      if (
        lineLower.includes('tổng chiết khấu') ||
        lineLower.includes('chiết khấu') ||
        lineLower.includes('chiet khau') ||
        lineLower.includes('giảm giá') ||
        lineLower.includes('giam gia') ||
        lineLower.includes('khuyến mãi') ||
        lineLower.includes('khuyen mai') ||
        lineLower.includes('voucher') ||
        lineLower.includes('discount')
      ) {
        const numbers = line.match(/(?:-\s*)?\d{1,3}(?:[.,]\d{3})+(?!\d)|\b\d{4,9}\b/g);
        if (numbers && numbers.length > 0) {
          const lastNum = numbers[numbers.length - 1];
          const clean = parseInt(lastNum.replace(/[.,\s-]/g, ''), 10);
          if (clean > 0) {
            discount = clean;
          }
        }
        continue;
      }

      // Check Net Payable lines (highest priority for final bill total)
      if (
        lineLower.includes('tổng tiền phải trả') ||
        lineLower.includes('tong tien phai tra') ||
        lineLower.includes('tiền phải trả') ||
        lineLower.includes('tien phai tra') ||
        lineLower.includes('khách phải trả') ||
        lineLower.includes('khach phai tra') ||
        lineLower.includes('phải thanh toán') ||
        lineLower.includes('phai thanh toan') ||
        lineLower.includes('phải trả') ||
        lineLower.includes('phai tra') ||
        lineLower.includes('khách trả') ||
        lineLower.includes('khach tra') ||
        lineLower.includes('tổng thanh toán') ||
        lineLower.includes('tong thanh toan') ||
        lineLower.includes('số tiền thanh toán') ||
        lineLower.includes('so tien thanh toan') ||
        lineLower.includes('thanh toán:') ||
        lineLower.includes('thanh toan:') ||
        lineLower.includes('zalopay') ||
        lineLower.includes('momo')
      ) {
        const numbers = line.match(/\b\d{1,3}(?:[.,]\d{3})+\b|\b\d{4,9}\b/g);
        if (numbers && numbers.length > 0) {
          const lastNum = numbers[numbers.length - 1];
          const clean = parseInt(lastNum.replace(/[.,]/g, ''), 10);
          if (clean > 0) {
            netPayable = clean;
          }
        }
        continue;
      }

      // Check Subtotal lines (gross total before discounts)
      if (
        lineLower.includes('tổng số/tổng cộng') ||
        lineLower.includes('tổng cộng') ||
        lineLower.includes('tong cong') ||
        lineLower.includes('tổng số') ||
        lineLower.includes('tổng tiền hàng') ||
        lineLower.includes('tong tien hang') ||
        lineLower.includes('tiền hàng') ||
        lineLower.includes('cộng tiền hàng') ||
        lineLower.includes('tạm tính') ||
        lineLower.includes('tam tinh') ||
        lineLower.includes('subtotal') ||
        (lineLower.includes('thành tiền') && !lineLower.includes('đơn giá') && !lineLower.includes('sl'))
      ) {
        const numbers = line.match(/\b\d{1,3}(?:[.,]\d{3})+\b|\b\d{4,9}\b/g);
        if (numbers && numbers.length > 0) {
          const lastNum = numbers[numbers.length - 1];
          const clean = parseInt(lastNum.replace(/[.,]/g, ''), 10);
          if (clean > 0) {
            subtotal = clean;
          }
        }
      }
    }

    // Calculate final total based on hierarchy and mathematical reconciliation
    let total: number | null = netPayable;

    if (!total) {
      if (subtotal && discount) {
        total = Math.max(0, subtotal - discount);
      } else if (subtotal) {
        total = subtotal;
      }
    }

    // Mathematical cross-validation:
    // If total equals subtotal but we also detected a discount, total must be net of discount
    if (total && subtotal && discount && total === subtotal) {
      total = Math.max(0, subtotal - discount);
    }

    // If total and subtotal exist, and subtotal > total, infer discount if not already set
    if (total && subtotal && subtotal > total && !discount) {
      discount = subtotal - total;
    }

    // Fallback: pick largest monetary number >= 1000 if total is still missing
    if (!total) {
      const allNumbers = request.ocrText.match(/\b\d{1,3}(?:[.,]\d{3})+\b/g);
      if (allNumbers && allNumbers.length > 0) {
        const parsed = allNumbers.map((n) => parseInt(n.replace(/[.,]/g, ''), 10)).filter((n) => n >= 1000);
        if (parsed.length > 0) {
          total = Math.max(...parsed);
          uncertainties.push('Tổng tiền được suy đoán từ con số lớn nhất trên hóa đơn.');
        }
      }
    }

    if (!total) {
      uncertainties.push('Không tìm thấy tổng số tiền thanh toán.');
    }

    // 4. Line Items Extraction
    const items: ValidatedReceiptItem[] = [];
    const excludedLineKeywords = [
      'tổng cộng', 'tong cong', 'tổng số', 'tong so', 'tổng tiền', 'tong tien', 'tổng thanh toán', 'tong thanh toan',
      'tổng chiết khấu', 'tong chiet khau', 'tổng bill', 'cong tien', 'cộng tiền',
      'tiền mặt', 'tien mat', 'tiền thừa', 'tien thua', 'tiền trả', 'tien tra', 'tiền thối',
      'khách trả', 'khach tra', 'trả lại', 'tra lai',
      'giảm giá', 'giam gia', 'chiết khấu', 'chiet khau', 'khuyến mãi', 'khuyen mai',
      'discount', 'voucher', 'hóa đơn', 'hoa don', 'bán hàng', 'ban hang',
      'số hd', 'so hd', 'số hđ', 'so hđ', 'ngày', 'ngay', 'giờ', 'gio', 'gib',
      'zalopay', 'momo', 'vnpay', 'tên hàng', 'ten hang', 'tên món', 'ten mon',
      'đơn giá', 'don gia', 'thành tiền', 'thanh tien', 'sl.', 'bàn', 'ban:',
      'khu', 'khu:', 'thu ngân', 'cảm ơn', 'cam on', 'hẹn gặp', 'hen gap',
      'tel', 'fax', 'đ/c', 'địa chỉ', 'mst', 'nhà hàng', 'nha hang', 'order'
    ];

    let pendingItemName: string | null = null;

    for (const line of lines) {
      const lineLower = line.toLowerCase();

      // Skip receipt metadata lines (hours, dates, tables, cashier, invoice numbers)
      if (VietnameseOcrEnhancer.isMetadataLine(line)) {
        pendingItemName = null;
        continue;
      }

      // Skip lines with excluded keywords
      if (excludedLineKeywords.some((kw) => lineLower.includes(kw))) {
        pendingItemName = null;
        continue;
      }

      const numMatches = line.match(/\b\d{1,3}(?:[.,]\d{3})+\b|\b\d{4,9}\b/g);
      if (!numMatches || numMatches.length === 0) {
        // Line without numbers might be an item name on its own line (multi-line item)
        if (VietnameseOcrEnhancer.isValidItemName(line)) {
          pendingItemName = line;
        }
        continue;
      }

      const lastPriceStr = numMatches[numMatches.length - 1];
      const totalPrice = parseInt(lastPriceStr.replace(/[.,]/g, ''), 10);
      if (totalPrice < 1000 || (total && totalPrice >= total)) {
        pendingItemName = null;
        continue;
      }

      let quantity = 1;
      let unitPrice = totalPrice;
      let rawName = line;

      if (pendingItemName) {
        rawName = pendingItemName;
        pendingItemName = null;

        // Try extracting quantity from the numbers line if available (e.g. "2 60,000 120,000")
        const leadingQty = line.match(/^\s*(\d{1,2})\s+/);
        if (leadingQty) {
          quantity = parseInt(leadingQty[1], 10);
          unitPrice = Math.floor(totalPrice / Math.max(1, quantity));
        }
      } else {
        // Pattern 1: [Name] [Qty] [UnitPrice] [TotalPrice] (e.g. "1 T2. CƠM NGHÊU & THỊ 2 30,000 60,000")
        const matchFull = line.match(
          /^(.+?)\s+(\d{1,2})\s+(\d{1,3}(?:[.,]\d{3})+|\d{4,9})\s+(\d{1,3}(?:[.,]\d{3})+|\d{4,9})$/
        );
        if (matchFull) {
          rawName = matchFull[1];
          quantity = parseInt(matchFull[2], 10);
          unitPrice = parseInt(matchFull[3].replace(/[.,]/g, ''), 10);
        } else {
          // Pattern 2: [Name] [Qty] [TotalPrice] (e.g. "2 T2. Aquafina 500ml 1 5,000")
          const matchWithQty = line.match(/^(.+?)\s+(\d{1,2})\s+(\d{1,3}(?:[.,]\d{3})+|\d{4,9})$/);
          if (matchWithQty && !/^\d+$/.test(matchWithQty[1].trim())) {
            rawName = matchWithQty[1];
            quantity = parseInt(matchWithQty[2], 10);
            unitPrice = Math.floor(totalPrice / Math.max(1, quantity));
          } else {
            // Pattern 3: [Name] [TotalPrice] (e.g. "Bánh mì sandwich 25.000")
            const matchSingle = line.match(/^(.+?)\s+(\d{1,3}(?:[.,]\d{3})+|\d{4,9})$/);
            if (matchSingle) {
              rawName = matchSingle[1];
            }
          }
        }
      }

      // Clean item name: strip leading indexing like "1. ", "1) ", "1 "
      let cleanName = rawName
        .replace(/^\d+[.)\s-]+\s*/, '')
        .replace(/^[^\w\u00C0-\u024F\u1EA0-\u1EF9]+|[^\w\u00C0-\u024F\u1EA0-\u1EF9]+$/g, '')
        .trim();

      // Must be a valid dish or item name (not pure numbers, timestamps or receipt artifacts)
      if (VietnameseOcrEnhancer.isValidItemName(cleanName)) {
        items.push({
          name: cleanName,
          quantity,
          unitPrice,
          totalPrice,
        });
      }
    }

    // 5. Category suggestion
    let suggestedCategoryId: string | null = 'cat_food'; // Default for supermarket / convenience receipts
    if (
      textUpper.includes('WINMART') ||
      textUpper.includes('CO.OP') ||
      textUpper.includes('CIRCLE K') ||
      textUpper.includes('FAMILYMART') ||
      textUpper.includes('FAMILY MART') ||
      textUpper.includes('GS25') ||
      textUpper.includes('7-ELEVEN') ||
      textUpper.includes('MINISTOP') ||
      textUpper.includes('HIGHLANDS') ||
      textUpper.includes('PHUC LONG')
    ) {
      suggestedCategoryId = 'cat_food';
    } else if (textUpper.includes('PETROL') || textUpper.includes('XĂNG') || textUpper.includes('GRAB') || textUpper.includes('BE ')) {
      suggestedCategoryId = 'cat_transport';
    } else if (textUpper.includes('PHARMACY') || textUpper.includes('LONG CHÂU') || textUpper.includes('AN KHANG')) {
      suggestedCategoryId = 'cat_health';
    } else if (textUpper.includes('TIKI') || textUpper.includes('SHOPEE') || textUpper.includes('FASHION') || textUpper.includes('ZARA')) {
      suggestedCategoryId = 'cat_shopping';
    }

    const rawResult = {
      merchantName,
      receiptDate,
      currency: 'VND' as const,
      subtotal,
      tax: null,
      discount,
      total,
      paymentMethod:
        request.ocrText.toLowerCase().includes('tiền mặt') || request.ocrText.toLowerCase().includes('tien mat')
          ? 'Tiền mặt'
          : 'Chuyển khoản/Ví điện tử',
      items,
      suggestedCategoryId,
      uncertainties,
    };

    // Runtime schema validation with Zod
    return ReceiptExtractionSchema.parse(rawResult);
  }
}
