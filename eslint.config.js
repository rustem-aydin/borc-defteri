// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    // React Compiler, ref tutulan Animated.Value kalıbını bu dosyalarda
    // işaretliyor. Kural yalnız bu dosyalara kapsanır; yeni kod hata alır.
    files: [
      'components/screens/calculate/SaveButton.tsx',
      'components/screens/calculate/TabBar.tsx',
      'components/screens/main/HomeSkeleton.tsx',
      'components/screens/main/WeekNavigator.tsx',
    ],
    rules: {
      'react-hooks/refs': 'warn',
    },
  },
  {
    // PIN ekranları 4 haneye ulaşınca işi effect içinde başlatıyor; akışı
    // yeniden yazmak bu değişikliğin kapsamı dışında.
    files: ['app/pin/setup.tsx'],
    rules: {
      'react-hooks/immutability': 'warn',
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
  {
    files: ['app/pin/unlock.tsx'],
    rules: {
      'react-hooks/immutability': 'warn',
    },
  },
  {
    // Toast, Reanimated shared value'larını callback içinde güncelliyor.
    files: ['components/ui/toast.tsx'],
    rules: {
      'react-hooks/immutability': 'warn',
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/preserve-manual-memoization': 'warn',
    },
  },
]);
