/**
 * Google Sign-In OAuth 2.0 Configuration for Firebase Authentication.
 *
 * How to populate GOOGLE_WEB_CLIENT_ID:
 * 1. In Firebase Console -> Project Settings -> Your Android App (com.pocketwise.app),
 *    add your debug/release SHA-1 certificate fingerprint.
 * 2. In Firebase Console -> Authentication -> Sign-in method -> Enable "Google".
 * 3. Re-download `android/app/google-services.json` and copy the `client_id` with `client_type: 3`
 *    (Web client auto-created by Google Service) into GOOGLE_WEB_CLIENT_ID below.
 */
export const GOOGLE_WEB_CLIENT_ID =
  '838280732037-2j8uh42cdhen8ot06hmdftakf7bnhnqe.apps.googleusercontent.com';
