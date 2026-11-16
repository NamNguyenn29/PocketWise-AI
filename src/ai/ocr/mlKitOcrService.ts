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

      const enhancedFullText = VietnameseOcrEnhancer.enhance(result.text || '');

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
