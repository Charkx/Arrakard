import { vi } from 'vitest';

/** Remplace le presse-papiers du navigateur ; à défaire avec `vi.unstubAllGlobals()`. */
export const withClipboard = (clipboard: Partial<Clipboard> | undefined): void => {
  vi.stubGlobal('navigator', Object.create(navigator, { clipboard: { value: clipboard } }));
};
