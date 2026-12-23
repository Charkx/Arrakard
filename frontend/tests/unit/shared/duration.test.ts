import { describe, expect, it } from 'vitest';
import { formatDuration } from '#src/shared/duration.ts';

describe('formatDuration', () => {
  it.each([
    [1865, '31:05'],
    [600, '10:00'],
  ])('%i secondes donnent %s', (seconds, text) => {
    expect(formatDuration(seconds)).toBe(text);
  });
});
