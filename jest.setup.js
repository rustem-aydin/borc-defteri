// Jest kurulumu: React act ortamı, RNTL matcher'ları ve native modül mock'ları.
global.IS_REACT_ACT_ENVIRONMENT = true;
require("@testing-library/react-native/matchers");

// Reanimated 4'ün native worklet yükleyicisi Jest altında yok. Grafiklerin
// kullandığı üç API (View, useAnimatedProps, withTiming) hafifçe taklit edilir.
jest.mock("react-native-reanimated", () => {
  const { View } = require("react-native");
  const Animated = {
    View,
    createAnimatedComponent: (component: unknown) => component,
  };
  return {
    __esModule: true,
    default: Animated,
    useAnimatedProps: (factory: () => unknown) => factory(),
    withTiming: (value: unknown) => value,
  };
});

// AsyncStorage'ın native modülü Jest altında yok; resmi mock kullanılır.
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);
