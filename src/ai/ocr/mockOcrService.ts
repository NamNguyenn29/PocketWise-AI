import { IOcrService, OcrResult } from './ocr.interface';

export class MockOcrService implements IOcrService {
  private fixtureText: string | null = null;

  setFixtureText(text: string | null): void {
    this.fixtureText = text;
  }

  async recognize(_imageUri: string): Promise<OcrResult> {
    return {
      text: this.fixtureText || '',
      language: 'vi',
    };
  }
}
