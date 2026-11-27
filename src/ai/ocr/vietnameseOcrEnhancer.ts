/**
 * Vietnamese OCR Enhancer
 * Specialized pre-processing, ASCII-folded Vietnamese keyword normalization, currency normalization,
 * and vertical-overlap columnar table reconstruction for Vietnamese thermal paper receipts.
 */

export class VietnameseOcrEnhancer {
  /**
   * Convert any Vietnamese string (including partially corrupted Latin OCR diacritics and 0/o swaps)
   * into normalized lowercase ASCII for 100% reliable keyword matching.
   * Example: "TỔNG CỘNG" / "TÔNG CÔNG" / "T0NG C0NG" -> "tong cong"
   */
  static toAsciiLower(input: string): string {
    if (!input) return '';
    let s = input
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[đð]/g, 'd');

    // Normalize common OCR digit-inside-word corruptions (e.g. "t0ng c0ng", "thanh t0an", "g1am g1a")
    s = s
      .replace(/\bt0ng\b/g, 'tong')
      .replace(/\bc0ng\b/g, 'cong')
      .replace(/\bt0an\b/g, 'toan')
      .replace(/\bh0a\b/g, 'hoa')
      .replace(/\bd0n\b/g, 'don');

    return s.replace(/\s{2,}/g, ' ').trim();
  }

  /**
   * Correct common OCR character corruptions and normalize currency numbers in Vietnamese receipt contexts.
   */
  static enhance(rawOcrText: string): string {
    if (!rawOcrText) return '';

    let text = rawOcrText;

    // 1. Clean dot-matrix stray noise characters (isolated ~, ^, |, _, =)
    text = text.replace(/^[~|^_=+*-]+\s*$/gm, '');

    // 2. Normalize broken currency numbers caused by thermal printer gaps or OCR misreads:
    // Apply twice to handle 3-group million numbers like "1 . 250 . 000" -> "1.250.000"
    text = text.replace(/(\b\d{1,3})\s*([.,])\s*(\d{3}\b)/g, '$1$2$3');
    text = text.replace(/(\b\d{1,3}[.,]\d{3})\s*([.,])\s*(\d{3}\b)/g, '$1$2$3');

    // Fix letter 'O'/'o' inside thousand groups: e.g. "15O.OOO" -> "150.000", "45.OO0" -> "45.000"
    text = text.replace(/\b(\d{1,3}[.,][0Oo]{3})\b/g, (m) => m.replace(/[Oo]/g, '0'));
    text = text.replace(/\b(\d[0Oo]{1,2}[.,][0Oo\d]{3})\b/g, (m) => m.replace(/[Oo]/g, '0'));

    // Strip trailing decimal zeroes on VND receipts: e.g. "142,000.00" or "142.000,00" -> "142.000"
    text = text.replace(/(\b\d{1,3}(?:[.,]\d{3})+)[.,]00\b/g, '$1');

    // Strip attached Vietnamese currency suffixes directly glued to numbers: "45.000đ", "45,000VND", "45.000d"
    text = text.replace(/(\b\d{1,3}(?:[.,]\d{3})+|\b\d{4,9})\s*(?:đ|₫|d|vnd|vnđ)\b/gi, '$1');

    // 3. Fix severe OCR garbled phrases observed on Vietnamese thermal receipts
    text = text.replace(/GIA\s+DWNGRP4[UỤ]\s+KIEN(?:\s+THU\s+KIESS)?/gi, 'Gia Dụng & Phụ Kiện');
    text = text.replace(/\bDWNGRP4[UỤ]\b/gi, 'Dụng & Phụ');
    text = text.replace(/\b([Gg])ia\s+([Dd])[uụ]ng\s*(?:&|va|và)?\s*([Pp])h[uụ]\s+([Kk])i[eệ]n\b/gi, 'Gia Dụng & Phụ Kiện');

    // 4. Fix common Vietnamese food/restaurant keywords affected by Latin OCR
    text = text.replace(
      /\b([Ll])[aâ]u\b(?=\s*(?:79k|\d+k|thái|thai|bò|bo|nấm|nam|dê|de|gà|ga|hải sản|hai san|thập cẩm|thap cam|chua cay|kim chi|ếch|ech|bò mỹ|bo my|mini|ly|cá|ca))/gi,
      '$1ẩu'
    );
    text = text.replace(/(quán|quan|tiệm|tiem|nhà hàng|nha hang)\s+([Ll])[aâ]u\b/gi, '$1 $2ẩu');

    // Châmn / Châm -> Chấm (e.g. "Châmn Muối", "Muối Châmn")
    text = text.replace(/\b([Cc])hâmn\b/gi, '$1hấm');
    text = text.replace(/\b([Cc])hamn\b/gi, '$1hấm');
    text = text.replace(/\b([Cc])ham\s+([Mm])u[oố]i\b/gi, '$1hấm $2uối');

    // Common Vietnamese dishes & groceries
    text = text.replace(/\b([Tt])rai\s+cay\b/gi, '$1rái cây');
    text = text.replace(/\b([Tt])hap\s+cam\b/gi, '$1hập cẩm');
    text = text.replace(/\b([Hh])ai\s+san\b/gi, '$1ải sản');
    text = text.replace(/\b([Bb])o\s+([Mm])y\b/gi, '$1ò $2ỹ');
    text = text.replace(/\b([Cc])uon\s+nam\b/gi, '$1uộn nấm');
    text = text.replace(/\b([Kk])hoai\s+tay\s+chien\b/gi, '$1hoai tây chiên');
    text = text.replace(/\b([Tt])ra\s+dao\b/gi, '$1rà đào');
    text = text.replace(/\b([Tt])ra\s+sua\b/gi, '$1rà sữa');
    text = text.replace(/\b([Cc])a\s+phe\b/gi, '$1à phê');
    text = text.replace(/\b([Bb])anh\s+mi\b/gi, '$1ánh mì');
    text = text.replace(/\b([Cc])om\s+tam\b/gi, '$1ơm tấm');
    text = text.replace(/\b([Bb])un\s+bo\b/gi, '$1ún bò');
    text = text.replace(/\b([Pp])ho\s+bo\b/gi, '$1hở bò');
    text = text.replace(/\b([Nn])uoc\s+ngot\b/gi, '$1ước ngọt');
    text = text.replace(/\b([Nn])uoc\s+suoi\b/gi, '$1ước suối');
    text = text.replace(/\b([Ss])ua\s+tuoi\b/gi, '$1ữa tươi');
    text = text.replace(/\b([Ss])ua\s+chua\b/gi, '$1ữa chua');
    text = text.replace(/\b([Ss])ieu\s+thi\b/gi, '$1iêu thị');
    text = text.replace(/\b([Cc])ua\s+hang\b/gi, '$1ửa hàng');
    text = text.replace(/\b([Nn])ha\s+hang\b/gi, '$1hà hàng');
    text = text.replace(/\b([Tt])ap\s+hoa\b/gi, '$1ạp hóa');

    // 5. Fix metadata & total keywords corrupted by OCR
    text = text.replace(/\b([Gg])i[bd]\s+(ra|vào|vao)\b/gi, '$1iờ $2');
    text = text.replace(/\b([Gg])io\s+(ra|vào|vao)\b/gi, '$1iờ $2');
    text = text.replace(/\b([Ss])[oôóốòỏõọơớờởỡợ0]?\s+([Hh][DdĐđ])\b/gi, '$1ố HĐ');

    text = text.replace(/\b([Tt])h[aà]nh\s+ti[eèề]n\b/gi, '$1hành tiền');
    text = text.replace(/\b([Tt])hanh\s+t[o0][aá]n\b/gi, '$1hanh toán');
    text = text.replace(/\b([ĐđDd])[oơ0]n\s+gi[aá]\b/gi, 'Đơn giá');

    text = text.replace(/\b([Tt])i[eề]n\s+m[aặ]t\b/gi, '$1iền mặt');
    text = text.replace(/\b([Tt])i[eề]n\s+th[uừ]a\b/gi, '$1iền thừa');
    text = text.replace(/\b([Tt])i[eề]n\s+th[oố]i\b/gi, '$1iền thối');
    text = text.replace(/\b([Kk])h[aá]ch\s+tr[aả]\b/gi, '$1hách trả');
    text = text.replace(/\b([Kk])h[aá]ch\s+[dđ][uư]a\b/gi, '$1hách đưa');
    text = text.replace(/\b([Tt])[oổô0]ng\s+c[oộô0]ng\b/gi, '$1ổng cộng');
    text = text.replace(/\b([Tt])[oổô0]ng\s+ti[eề]n\b/gi, '$1ổng tiền');
    text = text.replace(/\b([Tt])[oổô0]ng\s+thanh\s+t[o0][aá]n\b/gi, '$1ổng thanh toán');
    text = text.replace(/\b([Tt])[aạ]m\s+t[ií]nh\b/gi, '$1ạm tính');
    text = text.replace(/\b([Cc])hi[eế]t\s+kh[aấ]u\b/gi, '$1hiết khấu');
    text = text.replace(/\b([Gg])i[aả]m\s+gi[aá]\b/gi, '$1iảm giá');

    text = text.replace(/\b([Cc])am\s+on\b/gi, '$1ảm ơn');
    text = text.replace(/\b([Hh])en\s+gap\b/gi, '$1ẹn gặp');

    return text;
  }

  /**
   * Parse VND integer tokens from a line, filtering out dates, times, phone numbers,
   * and invoice IDs so only true monetary values are returned.
   */
  static extractMoneyValues(line: string): number[] {
    if (!line) return [];

    // 1. Strip out dates (dd/mm/yyyy, dd.mm.yyyy, yyyy-mm-dd, dd/mm/yy)
    let cleanedLine = line
      .replace(/\b\d{1,2}[/.-]\d{1,2}[/.-](?:20\d{2}|\d{2})\b/g, ' ')
      .replace(/\b20\d{2}[/.-]\d{1,2}[/.-]\d{1,2}\b/g, ' ');

    // 2. Strip out timestamps (e.g. 14:20, 20:41:05)
    cleanedLine = cleanedLine.replace(/\b\d{1,2}:\d{2}(?::\d{2})?\b/g, ' ');

    // 3. Strip out Vietnamese phone numbers and hotlines
    cleanedLine = cleanedLine
      .replace(/(?:\+84|0\d{1,2})[\s.-]?\d{3,4}[\s.-]?\d{3,4}\b/g, ' ')
      .replace(/\b1[89]00[\s.-]?\d{4}\b/g, ' ');

    // 4. Normalize broken spacing around dot/comma thousand separators and trailing .00
    cleanedLine = cleanedLine
      .replace(/(\b\d{1,3})\s*([.,])\s*(\d{3}\b)/g, '$1$2$3')
      .replace(/(\b\d{1,3}[.,]\d{3})\s*([.,])\s*(\d{3}\b)/g, '$1$2$3')
      .replace(/(\b\d{1,3}(?:[.,]\d{3})+)[.,]00\b/g, '$1');

    // 5. Convert space-separated thousand groups ending in 000 or 500 (e.g. "244 000" -> "244.000")
    cleanedLine = cleanedLine
      .replace(/\b(\d{1,3})\s+(\d{3})\s+(000|500)\b/g, '$1.$2.$3')
      .replace(/\b(\d{1,3})\s+(000|500)\b/g, '$1.$2');

    const results: number[] = [];
    const tokenRegex = /(?:\b\d{1,3}(?:[.,]\d{3})+\b|\b\d{4,9}\b)/g;
    const matches = cleanedLine.match(tokenRegex);
    if (!matches) return results;

    for (const raw of matches) {
      const hasThousandSep = /[.,]/.test(raw);
      const val = parseInt(raw.replace(/[.,\s]/g, ''), 10);
      if (isNaN(val) || val <= 0) continue;

      if (hasThousandSep) {
        if (val >= 1000 && (val % 100 === 0 || val % 50 === 0)) {
          results.push(val);
        }
      } else {
        if (val >= 1000 && val <= 500000000 && val % 100 === 0) {
          results.push(val);
        }
      }
    }

    return results;
  }

  /**
   * Clean and normalize merchant name from OCR line.
   */
  static cleanMerchantName(rawName: string): string {
    if (!rawName) return '';

    let cleaned = rawName.trim();

    cleaned = cleaned.replace(/^[\s([{<"'-]+/, '');
    cleaned = cleaned.replace(/[\s)\]}>"'-]+$/, '');
    cleaned = this.enhance(cleaned);
    cleaned = cleaned.replace(/\s{2,}/g, ' ').trim();

    if (cleaned.length > 0) {
      cleaned = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
    }

    return cleaned;
  }

  /**
   * Check if a line is a receipt metadata line (Date, Time, Table, Cashier, Ticket, Address, Phone, Header)
   * using ASCII-folded matching so diacritic corruption never lets metadata slip through.
   */
  static isMetadataLine(line: string): boolean {
    const l = line.trim().toLowerCase();
    const ascii = this.toAsciiLower(line);

    if (/\b\d{1,2}[:.]\d{2}(?::\d{2})?\b/.test(l)) {
      return true;
    }

    if (/(?:\+84|0\d{1,2})[\s.-]?\d{3,4}[\s.-]?\d{3,4}/.test(l) || /\b1[89]00[\s.-]?\d{4}\b/.test(l)) {
      return true;
    }

    const asciiMetadataKeywords = [
      'gio ra', 'gio vao', 'gib ra', 'gib vao', 'gid ra', 'gid vao',
      'ngay:', 'ngay ', 'so hd', 'so bill', 'ma hd', 'ma don',
      'ban:', 'ban so', 'khu:', 'lau:', 'tang:',
      'thu ngan', 'phuc vu', 'nhan vien',
      'order', 'check-in', 'check-out', 'stt',
      'hoa don', 'phieu thanh toan', 'phieu thu', 'phieu tam',
      'dia chi', 'd/c', 'đ/c', 'tel', 'phone', 'mst', 'hotline', 'sdt',
      'phuong ', 'quan ', 'duong ', 'tp.hcm', 'tphcm', 'ha noi',
      'cam on', 'hen gap', 'quy khach',
      'ban le', 'in luc', 'khach hang',
      'wifi', 'pass', 'mat khau', 'scan qr', 'quet ma', 'pos'
    ];

    if (asciiMetadataKeywords.some((kw) => ascii.includes(kw))) {
      return true;
    }

    if (ascii.includes(':')) {
      const prefix = ascii.split(':')[0].trim();
      const adminPrefixes = [
        'ban', 'khu', 'ca', 'quay', 'may', 'nv', 'tn',
        'khach', 'diem', 'hang', 'ma', 'id',
        'so', 'bill', 'hd', 'dc', 'dt', 'fax', 'gio', 'ngay'
      ];
      if (adminPrefixes.some((ap) => prefix === ap || prefix.startsWith(`${ap} `) || prefix.endsWith(` ${ap}`))) {
        return true;
      }
    }

    return false;
  }

  /**
   * Check if a candidate item name is a legitimate product or dish name.
   */
  static isValidItemName(name: string): boolean {
    const trimmed = name.trim();

    if (trimmed.length < 2) return false;

    if (/^[\d.,\sđvndk\-$%#*+/()]+$/i.test(trimmed)) {
      return false;
    }

    if (!/[a-zA-Z\u00C0-\u024F\u1EA0-\u1EF9]{2,}/.test(trimmed)) {
      return false;
    }

    const ascii = this.toAsciiLower(trimmed);
    const totalAsciiKeywords = [
      'tong cong', 'tong so', 'tong tien', 'tong thanh toan', 'thanh toan',
      'khach tra', 'khach dua', 'tien mat', 'tien thua', 'tien thoi',
      'chiet khau', 'giam gia', 'voucher', 'don gia', 'thanh tien',
      'ten hang', 'ten mon', 'gio ra', 'gio vao', 'gib ra', 'gib vao', 'gid', 'ngay',
      'so hd', 'so bill', 'ban:', 'ban so', 'khu:', 'lau:', 'tang:',
      'thu ngan', 'phuc vu', 'nhan vien', 'tam tinh', 'cong tien', 'tien hang',
      'thue', 'vat', 'gtgt', 'total', 'amount', 'thuc thu', 'phai tra'
    ];

    if (totalAsciiKeywords.some((kw) => ascii === kw || ascii.startsWith(`${kw}:`) || ascii.startsWith(`${kw} `))) {
      return false;
    }

    return true;
  }

  /**
   * Reconstruct natural reading order for multi-column receipt layouts using vertical overlap
   * and center proximity, preventing large-font TOTAL lines from merging with adjacent rows.
   */
  static reconstructColumnarLayout(
    lines: { text: string; boundingBox?: { x: number; y: number; width: number; height: number } }[]
  ): string {
    const validLines = lines.filter((l) => l.text && l.text.trim().length > 0);
    if (validLines.length === 0) return '';

    const hasBoxes = validLines.some((l) => l.boundingBox !== undefined);
    if (!hasBoxes) {
      return validLines.map((l) => l.text.trim()).join('\n');
    }

    const sorted = [...validLines].sort((a, b) => {
      const centerA = a.boundingBox ? a.boundingBox.y + a.boundingBox.height / 2 : 0;
      const centerB = b.boundingBox ? b.boundingBox.y + b.boundingBox.height / 2 : 0;
      return centerA - centerB;
    });

    type LineRow = {
      top: number;
      bottom: number;
      centerY: number;
      avgHeight: number;
      lines: { text: string; boundingBox?: { x: number; y: number; width: number; height: number } }[];
    };

    const rows: LineRow[] = [];

    for (const item of sorted) {
      if (!item.boundingBox) {
        rows.push({
          top: 0,
          bottom: 0,
          centerY: 0,
          avgHeight: 0,
          lines: [item],
        });
        continue;
      }

      const box = item.boundingBox;
      const itemCenterY = box.y + box.height / 2;

      let bestRow: LineRow | null = null;
      let bestDist = Infinity;

      for (const r of rows) {
        if (r.lines.length === 0 || !r.lines[0].boundingBox) continue;
        const refHeight = Math.max(14, Math.min(box.height, r.avgHeight));
        const tolerance = Math.max(12, refHeight * 0.68);
        const dist = Math.abs(itemCenterY - r.centerY);

        const hasHorizontalOverlap = r.lines.some((existing) => {
          if (!existing.boundingBox) return false;
          const overlapLeft = Math.max(box.x, existing.boundingBox.x);
          const overlapRight = Math.min(
            box.x + box.width,
            existing.boundingBox.x + existing.boundingBox.width
          );
          return overlapRight - overlapLeft > Math.min(box.width, existing.boundingBox.width) * 0.45;
        });

        if (!hasHorizontalOverlap && dist <= tolerance && dist < bestDist) {
          bestDist = dist;
          bestRow = r;
        }
      }

      if (bestRow) {
        bestRow.lines.push(item);
        bestRow.top = Math.min(bestRow.top, box.y);
        bestRow.bottom = Math.max(bestRow.bottom, box.y + box.height);
        const sumCenterY = bestRow.lines.reduce(
          (acc, l) => acc + (l.boundingBox ? l.boundingBox.y + l.boundingBox.height / 2 : 0),
          0
        );
        const sumHeight = bestRow.lines.reduce(
          (acc, l) => acc + (l.boundingBox ? l.boundingBox.height : 20),
          0
        );
        bestRow.centerY = sumCenterY / bestRow.lines.length;
        bestRow.avgHeight = sumHeight / bestRow.lines.length;
      } else {
        rows.push({
          top: box.y,
          bottom: box.y + box.height,
          centerY: itemCenterY,
          avgHeight: box.height,
          lines: [item],
        });
      }
    }

    rows.sort((a, b) => a.centerY - b.centerY);

    const rowStrings = rows.map((r) => {
      r.lines.sort((a, b) => (a.boundingBox?.x ?? 0) - (b.boundingBox?.x ?? 0));
      return r.lines.map((l) => l.text.trim()).join('   ');
    });

    return rowStrings.join('\n');
  }
}
