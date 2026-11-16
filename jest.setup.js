/* eslint-env jest */

jest.mock('react-native-screens', () => {
  const RealComponent = jest.requireActual('react-native-screens');
  return {
    ...RealComponent,
    enableScreens: jest.fn(),
  };
});

jest.mock('react-native-safe-area-context', () => {
  const mock = require('react-native-safe-area-context/jest/mock');
  return mock.default || mock;
});

jest.mock('react-native-image-picker', () => ({
  launchCamera: jest.fn(),
  launchImageLibrary: jest.fn(),
}));

jest.mock('@react-native-ml-kit/text-recognition', () => ({
  __esModule: true,
  default: {
    recognize: jest.fn().mockResolvedValue({
      text: '',
      blocks: [],
    }),
  },
  TextRecognitionScript: {
    LATIN: 'Latin',
  },
}));

jest.mock('@react-native-firebase/app', () => ({
  __esModule: true,
  default: {
    app: jest.fn(),
  },
}));

jest.mock('@react-native-firebase/auth', () => ({
  __esModule: true,
  getAuth: jest.fn(() => ({
    currentUser: null,
  })),
  signInWithEmailAndPassword: jest.fn(),
  createUserWithEmailAndPassword: jest.fn(),
  signOut: jest.fn(),
  sendPasswordResetEmail: jest.fn(),
  onAuthStateChanged: jest.fn(() => () => {}),
  updateProfile: jest.fn(),
}));

jest.mock('@react-native-firebase/database', () => ({
  __esModule: true,
  getDatabase: jest.fn(() => ({})),
  ref: jest.fn(() => ({})),
  set: jest.fn().mockResolvedValue(undefined),
  get: jest.fn().mockResolvedValue({
    exists: () => false,
    val: () => null,
  }),
  remove: jest.fn().mockResolvedValue(undefined),
}));
