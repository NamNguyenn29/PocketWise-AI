# PocketWise AI --- Hướng dẫn Thiết lập, Tích hợp Firebase & Vận hành

Ứng dụng quản lý tài chính cá nhân di động React Native, thiết kế theo kiến trúc **Local-First, On-device OCR & AI, Firebase-only, No Custom Backend**.

---

## 1. Hướng dẫn Tích hợp Firebase (Realtime Database, Auth & Storage)

Ứng dụng đã hoàn thiện sẵn toàn bộ kiến trúc Adapter, bảo mật UID isolation và quy tắc Firebase Security Rules:

### 1.1 Tải và cấu hình `google-services.json`
1. Đăng nhập vào [Firebase Console](https://console.firebase.google.com).
2. Tạo dự án mới (hoặc chọn dự án có sẵn): **PocketWise AI**.
3. Thêm ứng dụng Android với **Package name**: `com.pocketwise.app`.
4. Tải file cấu hình `google-services.json` từ Firebase Console.
5. Sao chép file vào thư mục:
   ```
   android/app/google-services.json
   ```

### 1.1b Kích hoạt Đăng nhập Google (Google Sign-In)
1. Lấy mã vân tay chứng chỉ **SHA-1** của keystore debug trên máy bạn:
   ```bash
   cd android && ./gradlew signingReport
   ```
   *(Hoặc dùng `keytool -list -v -keystore android/app/debug.keystore -alias androiddebugkey -storepass android -keypass android`)*
2. Trên **Firebase Console**:
   - Vào **Project Settings** → **Your apps (Android `com.pocketwise.app`)** → **Add fingerprint** và dán mã **SHA-1** vào.
   - Vào **Authentication** → **Sign-in method** → Bật nhà cung cấp **Google** (chọn email hỗ trợ dự án và bấm Save).
3. Tải lại file **`google-services.json`** mới nhất từ Firebase Console và ghi đè vào `android/app/google-services.json` (lúc này mảng `oauth_client` sẽ xuất hiện các client OAuth).
4. Sao chép giá trị `client_id` có `"client_type": 3` (Web client ID) trong `google-services.json` và dán vào hằng số `GOOGLE_WEB_CLIENT_ID` trong file:
   ```
   src/shared/constants/googleAuthConfig.ts
   ```

### 1.2 Triển khai Firebase Security Rules
Trong thư mục gốc đã có sẵn:
- **`database.rules.json`**: Quy tắc phân quyền bảo mật cho Firebase Realtime Database. Cấm truy cập chéo giữa các user, chỉ cho phép đọc/ghi tại `/users/{uid}/...` khi `auth.uid === $uid`.
- **`storage.rules`**: Quy tắc bảo mật cho Firebase Storage, chỉ cho phép tải và lưu trữ ảnh hóa đơn tại `/users/{uid}/receipts/{receiptId}/...`.

Bạn có thể triển khai rules qua Firebase CLI:
```bash
firebase deploy --only database,storage
```

---

## 2. Kiểm thử và Kiểm tra chất lượng mã nguồn

Dự án được cấu hình kiểm thử toàn diện với Jest, TypeScript Strict Mode và ESLint:

### Chạy kiểm thử tự động (Unit & Integration Tests)
```bash
npm test
```
*Hiện tại: 10 test suites, 35 tests passed 100%.*

### Kiểm tra cú pháp và kiểu dữ liệu (Strict TypeScript)
```bash
npm run typecheck
```
*Không có bất kỳ lỗi type nào (`strict: true`).*

### Kiểm tra quy chuẩn mã nguồn (ESLint)
```bash
npm run lint
```
*Đạt chuẩn 0 lỗi, 0 cảnh báo.*

---

## 3. Khởi chạy Ứng dụng trên Android

Đảm bảo bạn đã mở Android Emulator hoặc cắm thiết bị thật (bật USB Debugging):

```bash
# 1. Khởi động Metro Bundler
npm start

# 2. Build và cài đặt lên thiết bị Android
npm run android
```

---

## 4. Bảng kiểm tra Nghiệm thu (MVP Acceptance Checklist)

| Yêu cầu | Trạng thái | Ghi chú kiểm thử |
|---|---|---|
| Đăng ký, đăng nhập, khôi phục phiên | Hoàn thành | `authSlice.test.ts` pass |
| Quản lý thu nhập theo tháng | Hoàn thành | `incomeSlice.test.ts` pass |
| Quản lý giao dịch thủ công (CRUD) | Hoàn thành | `transactionSlice.test.ts` pass |
| Quét hóa đơn & On-device OCR | Hoàn thành | `receiptExtraction.test.ts` pass |
| Bóc tách JSON có cấu trúc | Hoàn thành | Zod validation & consistency check |
| Xác nhận từ người dùng trước khi tạo giao dịch | Hoàn thành | Bắt buộc confirm qua review modal |
| Tính toán tài chính bằng VND integer | Hoàn thành | `financialMath.test.ts` pass |
| Đồng bộ ngoại tuyến & Idempotent queue | Hoàn thành | `syncEngine.test.ts` pass |
| Phân tích tài chính MoM & Hạn mức ngân sách | Hoàn thành | `budgetMath.test.ts` pass |
| Trợ lý AI đưa ra lời khuyên kèm bằng chứng | Hoàn thành | `patternDetector.test.ts` pass |
| Không sử dụng custom backend | Tuân thủ 100% | Chỉ dùng Local SQLite & Firebase |
