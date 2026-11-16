import { z } from 'zod';

export const ReceiptItemSchema = z.object({
  name: z.string().min(1),
  quantity: z.number().int().positive().nullable(),
  unitPrice: z.number().int().nonnegative().nullable(),
  totalPrice: z.number().int().nonnegative().nullable(),
});

export const ReceiptExtractionSchema = z.object({
  merchantName: z.string().nullable(),
  receiptDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Định dạng ngày phải là YYYY-MM-DD')
    .nullable(),
  currency: z.literal('VND'),
  subtotal: z.number().int().nonnegative().nullable(),
  tax: z.number().int().nonnegative().nullable(),
  discount: z.number().int().nonnegative().nullable(),
  total: z.number().int().nonnegative().nullable(),
  paymentMethod: z.string().nullable(),
  items: z.array(ReceiptItemSchema),
  suggestedCategoryId: z.string().nullable(),
  uncertainties: z.array(z.string()),
});

export type ValidatedReceiptExtraction = z.infer<typeof ReceiptExtractionSchema>;
export type ValidatedReceiptItem = z.infer<typeof ReceiptItemSchema>;
