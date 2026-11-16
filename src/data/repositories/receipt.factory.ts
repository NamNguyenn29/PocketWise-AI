import { IReceiptRepository } from '../../domain/repositories/receipt.repository';
import { IOcrService } from '../../ai/ocr/ocr.interface';
import { IReceiptExtractor } from '../../ai/extraction/extraction.interface';
import { LocalReceiptRepository } from '../local/localReceipt.repository';
import { MlKitOcrService } from '../../ai/ocr/mlKitOcrService';
import { RuleBasedExtractor } from '../../ai/extraction/ruleBasedExtractor';
import { QwenLlamaExtractor } from '../../ai/extraction/qwenLlamaExtractor';

let receiptRepoInstance: IReceiptRepository = new LocalReceiptRepository();
let ocrServiceInstance: IOcrService = new MlKitOcrService();
let extractorInstance: IReceiptExtractor = new RuleBasedExtractor();

export const getReceiptRepository = (): IReceiptRepository => receiptRepoInstance;
export const setReceiptRepository = (repo: IReceiptRepository): void => {
  receiptRepoInstance = repo;
};

export const getOcrService = (): IOcrService => ocrServiceInstance;
export const setOcrService = (service: IOcrService): void => {
  ocrServiceInstance = service;
};

export const getReceiptExtractor = (): IReceiptExtractor => extractorInstance;
export const setReceiptExtractor = (extractor: IReceiptExtractor): void => {
  extractorInstance = extractor;
};

/**
 * Enable Qwen on-device SLM model with a given local GGUF model path.
 */
export const enableQwenOnDeviceModel = (modelFilePath: string): QwenLlamaExtractor => {
  const qwenExtractor = new QwenLlamaExtractor({
    modelPath: modelFilePath,
    contextSize: 2048,
    threads: 4,
    temperature: 0.1,
  });
  setReceiptExtractor(qwenExtractor);
  return qwenExtractor;
};
