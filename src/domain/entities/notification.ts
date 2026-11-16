export type NotificationType =
  | 'budget_warning'
  | 'budget_exceeded'
  | 'transaction_added'
  | 'receipt_scanned'
  | 'income_reminder'
  | 'ai_insight'
  | 'sync_success';

export type AppNotification = {
  id: string;
  uid: string;
  type: NotificationType;
  title: string;
  message: string;
  timestamp: string; // ISO 8601 string
  isRead: boolean;
  relatedId?: string;
  data?: Record<string, string | number>;
};
