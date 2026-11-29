import { FFMotionService } from '@ff/motion/ff-motion.service';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@angular/core', () => ({
  inject: vi.fn(),
  Injectable: () => vi.fn(),
  LOCALE_ID: 'LOCALE_ID',
}));
vi.mock('@ff/input/ff-tokens', () => ({ FF_REDUCED_MOTION: {} }));

describe('FFMotionService.fadeOut', () => {
  it('reuses the running fade for a repeat call on the same element', () => {
    const service = new FFMotionService();
    const el = document.createElement('div');
    expect(service.fadeOut(el)).toBe(service.fadeOut(el));
  });

  it('starts separate fades for different elements', () => {
    const service = new FFMotionService();
    const a = service.fadeOut(document.createElement('div'));
    const b = service.fadeOut(document.createElement('div'));
    expect(a).not.toBe(b);
  });
});
