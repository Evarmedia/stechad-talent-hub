import { expect, it } from 'vitest';
import { meetingUrl } from './meetingUrl';

it('keeps web addresses, and turns anything else into one so it cannot run as a script', () => {
  expect(meetingUrl('https://zoom.us/j/1')).toBe('https://zoom.us/j/1');
  expect(meetingUrl('zoom.us/j/1')).toBe('https://zoom.us/j/1');
  for (const link of ['javascript:alert(1)', ' javascript:alert(1)', 'http-x:alert(1)', 'data:text/html,x']) expect(meetingUrl(link)).toMatch(/^https:\/\//);
});
