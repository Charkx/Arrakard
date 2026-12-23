import { describe, expect, it } from 'vitest';
import { withoutDiscordReturn } from '#src/data/discord-return.ts';

describe('withoutDiscordReturn', () => {
  it.each([
    ['', ''],
    ['?code=abc&sb_flow_id=1', ''],
    ['#error=access_denied&error_code=x&error_description=non&sb=', ''],
    ['?page=2&code=abc', '?page=2'],
    ['?page=2', '?page=2'],
    ['#une-ancre', '#une-ancre'],
  ])('de « %s », garde « %s »', (part, kept) => {
    expect(withoutDiscordReturn(part)).toBe(kept);
  });
});
