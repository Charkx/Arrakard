import { describe, expect, it, vi } from 'vitest';
import { loadOnce } from '#src/data/load-once.ts';

describe('loadOnce', () => {
  it('charge au premier appel seulement, puis redonne le même résultat', async () => {
    const load = vi.fn(() => Promise.resolve('connexion'));
    const source = loadOnce(load);
    expect(load).not.toHaveBeenCalled();

    const results = [await source(), await source()];

    expect(results).toEqual(['connexion', 'connexion']);
    expect(load).toHaveBeenCalledOnce();
  });

  it('recharge après un échec', async () => {
    const load = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error('réseau coupé'))
      .mockResolvedValue('connexion');
    const source = loadOnce(load);
    await expect(source()).rejects.toThrow('réseau coupé');

    const result = await source();

    expect(result).toBe('connexion');
  });
});
