import {
  ffModalClose,
  ffModalCloseAll,
  ffModalCloseTop,
  ffModalHasAnyOpen,
  ffModalIsOpen,
  ffModalIsTopmost,
  ffModalOpen,
} from '@ff/modal/ff-modal-stack';
import { beforeEach, describe, expect, it } from 'vitest';

declare module '@ff/interfaces/ff-modal' {
  interface FFModalRegistry {
    'test-a': true;
    'test-b': true;
    'test-c': true;
  }
}

beforeEach(() => {
  ffModalCloseAll();
});

describe('ffModalOpen', () => {
  it('adds a modal to the stack', () => {
    ffModalOpen('test-c');
    expect(ffModalIsOpen('test-c')).toBe(true);
  });

  it('does not duplicate an already-open modal', () => {
    ffModalOpen('test-c');
    ffModalOpen('test-c');
    ffModalOpen('test-b');
    ffModalClose('test-b');
    expect(ffModalIsOpen('test-c')).toBe(true);
  });
});

describe('ffModalClose', () => {
  it('removes a specific modal regardless of stack position', () => {
    ffModalOpen('test-c');
    ffModalOpen('test-b');
    ffModalClose('test-c');
    expect(ffModalIsOpen('test-c')).toBe(false);
    expect(ffModalIsOpen('test-b')).toBe(true);
  });
});

describe('ffModalCloseTop', () => {
  it('removes only the most recently opened modal', () => {
    ffModalOpen('test-c');
    ffModalOpen('test-b');
    ffModalCloseTop();
    expect(ffModalIsOpen('test-b')).toBe(false);
    expect(ffModalIsOpen('test-c')).toBe(true);
  });

  it('does nothing when the stack is empty', () => {
    ffModalCloseTop();
    expect(ffModalHasAnyOpen()).toBe(false);
  });
});

describe('ffModalIsTopmost', () => {
  it('is true only for the last-opened modal', () => {
    ffModalOpen('test-c');
    ffModalOpen('test-b');
    expect(ffModalIsTopmost('test-b')).toBe(true);
    expect(ffModalIsTopmost('test-c')).toBe(false);
  });
});

describe('ffModalHasAnyOpen', () => {
  it('reflects whether the stack is empty', () => {
    expect(ffModalHasAnyOpen()).toBe(false);
    ffModalOpen('test-a');
    expect(ffModalHasAnyOpen()).toBe(true);
  });
});

describe('ffModalCloseAll', () => {
  it('empties the stack', () => {
    ffModalOpen('test-c');
    ffModalOpen('test-b');
    ffModalCloseAll();
    expect(ffModalHasAnyOpen()).toBe(false);
  });
});
