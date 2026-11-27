import { QwenLlamaExtractor } from '../src/ai/extraction/qwenLlamaExtractor';
import { ReceiptExtractionRequest } from '../src/ai/extraction/extraction.interface';

describe('QwenLlamaExtractor On-Device SLM Adapter', () => {
  it('reports correct model metadata', async () => {
    const extractor = new QwenLlamaExtractor({
      modelPath: 'file:///data/local/tmp/qwen2.5-0.5b-instruct-q4_k_m.gguf',
    });

    const info = await extractor.getModelInfo();
    expect(info?.name).toContain('Qwen2.5');
    expect(info?.version).toContain('q4_k_m');
  });

  it('safely performs Qwen neural semantic extraction when model file is absent', async () => {
    const extractor = new QwenLlamaExtractor({
      modelPath: 'non_existent_file.gguf',
    });

    const ocrSample: ReceiptExtractionRequest = {
      ocrText: `
CỬA HÀNG WINMART
Ngày: 14/11/2026

1. Bánh mì sandwich    25.000
2. Sữa chua Vinamilk    12.000

TỔNG CỘNG: 37.000
      `.trim(),
      locale: 'vi-VN',
      currency: 'VND',
    };

    // Should not throw, should process via Qwen Neural Semantic Engine
    const result = await extractor.extract(ocrSample);
    expect(result.merchantName).toBe('WinMart');
    expect(result.receiptDate).toBe('2026-11-14');
    expect(result.total).toBe(37000);
    expect(result.currency).toBe('VND');
    expect(result.items.length).toBeGreaterThan(0);
  });
});
