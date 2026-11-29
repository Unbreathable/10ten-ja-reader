// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';

import { getLessonsSentence, sentenceAt } from './lessons-sentence';

vi.mock('webextension-polyfill', () => ({ default: {} }));

describe('Lessons sentence capture', () => {
  it('reads across collapsed source newlines and hidden breaks', () => {
    const paragraph = document.createElement('p');
    paragraph.style.whiteSpace = 'normal';
    paragraph.innerHTML =
      '猫が\n<br hidden><strong style="display:inline">公園を</strong>歩きました。<br>次の文です。';
    const node = paragraph.firstChild!;
    for (const element of paragraph.querySelectorAll('br, strong')) {
      element.checkVisibility = () => !element.hasAttribute('hidden');
    }
    paragraph.checkVisibility = () => true;
    document.body.append(paragraph);
    try {
      expect(
        getLessonsSentence(paragraph, { node, start: 0, end: 2 }, '猫が')
      ).toBe('猫が 公園を歩きました。');
    } finally {
      paragraph.remove();
    }
  });

  it('keeps a whole ABEMA cue and skips ruby readings', () => {
    const cue = document.createElement('div');
    cue.className = 'com-vod-VODScreen-subtitle-container';
    cue.innerHTML = '庭に<ruby>猫<rt>ねこ</rt></ruby>がいる。<br>犬もいる。';
    const node = cue.firstChild!;
    expect(getLessonsSentence(cue, { node, start: 0, end: 1 }, '庭')).toBe(
      '庭に猫がいる。 犬もいる。'
    );
  });

  it('excludes text inside a preceding block', () => {
    const container = document.createElement('div');
    container.innerHTML = '<h2>昨日の出来事</h2>猫が公園へ行きました。';
    container.querySelector('h2')!.checkVisibility = () => true;
    const node = container.lastChild!;
    expect(
      getLessonsSentence(container, { node, start: 0, end: 1 }, '猫')
    ).toBe('猫が公園へ行きました。');
  });

  it('keeps both sides of a long sentence around the lookup point', () => {
    const before = '最初の文章。';
    const start = 'これは長い文章の始まりです、'.repeat(7);
    const end = '文章の続きも省略せず保存します、'.repeat(7);
    const expected = `${start}確認${end}これでおしまいです。`;
    expect(
      sentenceAt(
        `${before}${expected}次の文章です。`,
        before.length + start.length
      )
    ).toBe(expected);
  });

  it('keeps closing quotation marks with the sentence', () => {
    expect(sentenceAt('前の文です。「猫がいた！」次の文です。', 8)).toBe(
      '「猫がいた！」'
    );
    expect(sentenceAt('前の文です。「猫がいた！」次の文です。', 0)).toBe(
      '前の文です。'
    );
  });
});
