import TextRecognition, { TextRecognitionScript } from '@react-native-ml-kit/text-recognition';
import { IOcrService, OcrResult } from './ocr.interface';
import { VietnameseOcrEnhancer } from './vietnameseOcrEnhancer';

export class MlKitOcrService implements IOcrService {
  async recognize(imageUri: string): Promise<OcrResult> {
    try {
      const result = await TextRecognition.recognize(
        imageUri,
        TextRecognitionScript.LATIN
      );

      const allLines: {
        text: string;
        boundingBox?: { x: number; y: number; width: number; height: number };
      }[] = [];

      for (const block of result.blocks || []) {
        for (const line of block.lines || []) {
          allLines.push({
            text: line.text,
            boundingBox: line.frame
              ? {
                  x: line.frame.left,
                  y: line.frame.top,
                  width: line.frame.width,
                  height: line.frame.height,
                }
              : undefined,
          });
        }
      }

      let rawText = result.text || '';
      if (allLines.length > 0 && allLines.some((l) => l.boundingBox !== undefined)) {
        rawText = VietnameseOcrEnhancer.reconstructColumnarLayout(allLines);
      }

      const enhancedFullText = VietnameseOcrEnhancer.enhance(rawText);

      const blocks = (result.blocks || []).map((b) => ({
        text: VietnameseOcrEnhancer.enhance(b.text || ''),
        boundingBox: b.frame
          ? {
              x: b.frame.left,
              y: b.frame.top,
              width: b.frame.width,
              height: b.frame.height,
            }
          : undefined,
      }));

      return {
        text: enhancedFullText,
        blocks,
        language: 'vi',
      };
    } catch (error) {
      console.warn('ML Kit OCR recognition error:', error);
      return {
        text: '',
        blocks: [],
        language: 'vi',
      };
    }
  }
}
