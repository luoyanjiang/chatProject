import { beforeEach, vi } from 'vitest';

beforeEach(() => {
  vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', '');
});
