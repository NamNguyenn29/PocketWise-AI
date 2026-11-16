module.exports = {
  preset: '@react-native/jest-preset',
  setupFiles: ['./jest.setup.js'],
  moduleNameMapper: {
    '^lucide-react-native$':
      '<rootDir>/node_modules/lucide-react-native/dist/cjs/lucide-react-native.js',
  },
  transformIgnorePatterns: [
    'node_modules/(?!(@react-native|react-native|@react-native-community|@react-navigation|react-redux|@reduxjs|immer|redux|lucide-react-native|react-native-paper|react-native-safe-area-context|react-native-screens|react-native-svg|react-native-image-picker|@react-native-ml-kit|@react-native-firebase)/)',
  ],
};
