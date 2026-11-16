/**
 * Vietnamese OCR Enhancer
 * Specialized pre-processing and heuristic correction for Vietnamese thermal paper receipts.
 * Solves character distortions, diacritic stripping, thermal printer noise,
 * and metadata/item separation caused by ML Kit LATIN script recognition.
 */

export class VietnameseOcrEnhancer {
  /**
   * Correct common OCR character corruptions in Vietnamese receipt contexts.
   */
  static enhance(rawOcrText: string): string {
    if (!rawOcrText) return '';

    let text = rawOcrText;

    // 1. Clean dot-matrix stray noise characters (isolated ~, ^, |, _, =)
    text = text.replace(/^[~|^_=+*-]+\s*$/gm, '');

    // 2. Fix common Vietnamese food/restaurant keywords affected by Latin OCR
    // Lẩu / Lâu -> Lẩu
    text = text.replace(/\b([Ll])[aâ]u\b(?=\s*(?:79k|\d+k|thái|bò|nấm|dê|gà|hải sản|thập cẩm|chua cay|kim chi|ếch|bò mỹ))/gi, '$1ẩu');
    text = text.replace(/(quán|tiệm|nhà hàng)\s+([Ll])[aâ]u\b/gi, '$1 $2ẩu');

    // Châmn / Châm -> Chấm (e.g. "Châmn Muối", "Muối Châmn")
    text = text.replace(/\b([Cc])hâmn\b/gi, '$1hấm');
    text = text.replace(/\b([Cc])hamn\b/gi, '$1hấm');

    // Trái cây / Trai cay
    text = text.replace(/\b([Tt])rai cay\b/gi, '$1rái cây');

    // 3. Fix metadata lines corrupted by OCR
    // "Gib ra:" / "Gid ra:" / "Gio ra:" -> "Giờ ra:"
    text = text.replace(/\b([Gg])i[bd]\s+(ra|vào|vao)\b/gi, '$1iờ $2');
    text = text.replace(/\b([Gg])io\s+(ra|vào|vao)\b/gi, '$1iờ $2');

    // "Số HD:" / "So HD:" / "Sô HD:" / "Số HĐ:" -> "Số HĐ:"
    text = text.replace(/\b([Ss])[oôóốòỏõọơớờởỡợ]?\s+([Hh][DdĐđ])\b/gi, '$1ố HĐ');

    // "Thanh tien" -> "Thành tiền", "Don gia" -> "Đơn giá"
    text = text.replace(/\b([Tt])hanh\s+ti[eè]n\b/gi, '$1hành tiền');
    text = text.replace(/\b([ĐđDd])on\s+gia\b/gi, 'Đơn giá');

    // "Tien mat" -> "Tiền mặt", "Tien thua" -> "Tiền thừa"
    text = text.replace(/\b([Tt])ien\s+mat\b/gi, '$1iền mặt');
    text = text.replace(/\b([Tt])ien\s+thua\b/gi, '$1iền thừa');
    text = text.replace(/\b([Tt])ien\s+thoi\b/gi, '$1iền thối');
    text = text.replace(/\b([Kk])hach\s+tra\b/gi, '$1hách trả');
    text = text.replace(/\b([Tt])ong\s+cong\b/gi, '$1ổng cộng');
    text = text.replace(/\b([Tt])ong\s+tien\b/gi, '$1ổng tiền');

    // "Cam on" -> "Cảm ơn", "Hen gap lai" -> "Hẹn gặp lại"
    text = text.replace(/\b([Cc])am\s+on\b/gi, '$1ảm ơn');
    text = text.replace(/\b([Hh])en\s+gap\b/gi, '$1ẹn gặp');

    return text;
  }

  /**
   * Clean and normalize merchant name from OCR line.
   * Strips extraneous surrounding punctuation (e.g. "(Lâu 79K & Trái Cây Châmn Muối" -> "Lẩu 79K & Trái Cây Chấm Muối")
   */
  static cleanMerchantName(rawName: string): string {
    if (!rawName) return '';

    let cleaned = rawName.trim();

    // Strip leading bracket/quotes: e.g. "(Lâu 79k" -> "Lâu 79k"
    cleaned = cleaned.replace(/^[\s(\[{<"'-]+/, '');
    // Strip trailing bracket/quotes
    cleaned = cleaned.replace(/[\s)\]}>"'-]+$/, '');

    // Apply Vietnamese receipt corrections
    cleaned = this.enhance(cleaned);

    // Capitalize properly if needed
    if (cleaned.length > 0) {
      cleaned = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
    }

    return cleaned;
  }

  /**
   * Check if a line is a receipt metadata line (Date, Time, Table, Cashier, Ticket, Header)
   * that should never be mistaken for a purchased item or currency figure.
   */
  static isMetadataLine(line: string): boolean {
    const l = line.trim().toLowerCase();

    // Skip lines with colon ':' typically indicating field headers:
    // e.g. "Giờ ra: 20:41", "Số HĐ: 80.307", "Bàn: 05", "Thu ngân: NV01"
    if (line.includes(':')) {
      return true;
    }

    // Skip lines containing timestamps (e.g. 20:41, 20.41, 14:05:22)
    if (/\b\d{1,2}[:.]\d{2}(?::\d{2})?\b/.test(l)) {
      return true;
    }

    // Skip lines containing invoice / order / cashier / table / store identifiers
    const metadataKeywords = [
      'giờ', 'gio', 'gib', 'gid',
      'ngày', 'ngay',
      'số hđ', 'so hd', 'số hd', 'so hđ', 'số bill', 'so bill', 'số:', 'so:',
      'bàn', 'ban', 'khu', 'lầu', 'tầng',
      'thu ngân', 'thu ngan', 'phục vụ', 'phuc vu', 'nhân viên', 'nhan vien',
      'order', 'check-in', 'check-out', 'stt',
      'hóa đơn', 'hoa don', 'phiếu thanh toán', 'phieu thanh toan', 'phiếu thu',
      'địa chỉ', 'dia chi', 'đ/c', 'tel', 'phone', 'mst', 'hotline',
      'cảm ơn', 'cam on', 'hẹn gặp', 'hen gap',
      'bán lẻ', 'ban le', 'in lúc', 'in luc', 'khách hàng', 'khach hang'
    ];

    if (metadataKeywords.some((kw) => l.includes(kw))) {
      return true;
    }

    return false;
  }

  /**
   * Check if a candidate item name is a legitimate product or dish name.
   * Eliminates pure numbers (e.g. "142,000", "000"), dates, or pure punctuation.
   */
  static isValidItemName(name: string): boolean {
    const trimmed = name.trim();

    // Must be at least 2 characters long
    if (trimmed.length < 2) return false;

    // Must NOT be pure numbers, currency symbols, or separators
    if (/^[\d.,\sđvnd\-$%#*+/()]+$/i.test(trimmed)) {
      return false;
    }

    // Must contain at least 2 consecutive alphabetic characters (Vietnamese or Latin)
    if (!/[a-zA-Z\u00C0-\u024F\u1EA0-\u1EF9]{2,}/.test(trimmed)) {
      return false;
    }

    // Reject common receipt total or header phrases that slip through
    const totalKeywords = [
      'tổng cộng', 'tong cong', 'tổng số', 'tong so', 'tổng tiền', 'tong tien',
      'tổng thanh toán', 'tong thanh toan', 'thanh toán', 'thanh toan',
      'khách trả', 'khach tra', 'tiền mặt', 'tien mat', 'tiền thừa', 'tien thua',
      'chiết khấu', 'chiet khau', 'giảm giá', 'giam gia', 'voucher', 'đơn giá', 'don gia',
      'thành tiền', 'thanh tien', 'tên hàng', 'ten hang', 'tên món', 'ten mon'
    ];

    const l = trimmed.toLowerCase();
    if (totalKeywords.some((kw) => l === kw || l.startsWith(`${kw}:`))) {
      return false;
    }

    return true;
  }
}
