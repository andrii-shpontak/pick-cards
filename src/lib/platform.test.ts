import { describe, expect, it } from 'vitest';
import { installPlatform, isIos, type PlatformEnv } from './platform';

const ANDROID_CHROME =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';
const IPHONE_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const IPAD_DESKTOP_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15';
const MAC_SAFARI = IPAD_DESKTOP_UA;
const DESKTOP_CHROME =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

function env(userAgent: string, maxTouchPoints: number, standalone = false): PlatformEnv {
  return { userAgent, maxTouchPoints, standalone };
}

describe('isIos', () => {
  it('detects iPhone Safari', () => {
    expect(isIos(env(IPHONE_SAFARI, 5))).toBe(true);
  });

  it('detects an iPad that sends a desktop user agent', () => {
    expect(isIos(env(IPAD_DESKTOP_UA, 5))).toBe(true);
  });

  it('does not mistake a touchless Mac for an iPad', () => {
    expect(isIos(env(MAC_SAFARI, 0))).toBe(false);
  });

  it('rejects Android and desktop Chrome', () => {
    expect(isIos(env(ANDROID_CHROME, 5))).toBe(false);
    expect(isIos(env(DESKTOP_CHROME, 0))).toBe(false);
  });
});

describe('installPlatform', () => {
  it('maps devices to instruction sets', () => {
    expect(installPlatform(env(IPHONE_SAFARI, 5))).toBe('ios');
    expect(installPlatform(env(IPAD_DESKTOP_UA, 5))).toBe('ios');
    expect(installPlatform(env(ANDROID_CHROME, 5))).toBe('other');
    expect(installPlatform(env(DESKTOP_CHROME, 0))).toBe('other');
  });

  it('reports standalone before anything else', () => {
    expect(installPlatform(env(IPHONE_SAFARI, 5, true))).toBe('standalone');
    expect(installPlatform(env(ANDROID_CHROME, 5, true))).toBe('standalone');
  });
});
