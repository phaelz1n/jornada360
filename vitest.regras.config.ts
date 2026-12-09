import { defineConfig } from 'vitest/config';

/* Testes das regras de segurança do Firestore. Exigem o emulador (Java + firebase-tools):
 * rode com `npm run test:regras`, que sobe o emulador, executa e derruba. */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['regras/**/*.test.ts'],
    fileParallelism: false,
  },
});
