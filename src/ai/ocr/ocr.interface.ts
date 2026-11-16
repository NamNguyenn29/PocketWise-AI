export type OcrBlock = {
  text: string;
  boundingBox?: { x: number; y: number; width: number; height: number };
};

export type OcrResult = {
  text: string;
  blocks?: OcrBlock[];
  language?: string;
};

export interface IOcrService {
  recognize(imageUri: string): Promise<OcrResult>;
}
