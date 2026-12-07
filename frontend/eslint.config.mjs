import { defineConfig, globalIgnores } from 'eslint/config';
import webVitals from 'eslint-config-next/core-web-vitals';

export default defineConfig([
  ...webVitals,
  {
    rules: {
      // Los diagnósticos del compilador se incorporan como avisos al migrar desde Next 14.
      'react-hooks/immutability': 'warn',
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
  globalIgnores(['coverage/**', 'playwright-report/**', 'test-results/**']),
]);
