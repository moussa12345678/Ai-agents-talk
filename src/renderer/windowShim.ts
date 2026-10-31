// وصول آمن لـ window.zenith (سهل المحاكاة في اختبارات jsdom)
import type { ZenithApi } from '@shared/contracts/ipc';

export const window: { zenith: ZenithApi } = globalThis as unknown as { zenith: ZenithApi };
