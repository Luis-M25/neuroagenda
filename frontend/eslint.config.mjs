import { defineConfig, globalIgnores } from 'eslint/config';
import webVitals from 'eslint-config-next/core-web-vitals';

export default defineConfig([
  ...webVitals,
  {
    rules: {
      // El backend guarda el texto tal como llega; React lo escapa al mostrarlo. Insertar HTML crudo rompería esa garantía.
      'react/no-danger': 'error',
    },
  },
  globalIgnores(['coverage/**', 'playwright-report/**', 'test-results/**']),
]);
