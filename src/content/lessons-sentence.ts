import { OVERLAID_CAPTION_SELECTOR } from './get-cursor-position';
import {
  getInlineScope,
  isBlockBoundary,
  isVisibleTextNode,
} from './scan-text';
import type { NodeRange } from './text-range';

const segmenter = new Intl.Segmenter('ja', { granularity: 'sentence' });
const maxSentenceLength = 16384;

export function sentenceAt(text: string, offset: number): string {
  const segment = segmenter.segment(text).containing(offset);
  if (!segment) {
    return '';
  }

  // ICU can leave a Japanese opening quote on the preceding sentence.
  const opening =
    /[\p{Ps}\p{Pi}]+$/u.exec(text.slice(0, segment.index))?.[0] || '';
  const sentence = segment.segment.trimEnd();
  const trailingOpening = /[\p{Ps}\p{Pi}]+$/u.exec(sentence)?.[0] || '';
  return `${opening}${sentence.slice(0, sentence.length - trailingOpening.length)}`.trim();
}

function getCaptionText(caption: HTMLElement): string {
  if (!caption.querySelector('rt, rp'))
    {return caption.innerText || caption.textContent || '';}

  const clone = caption.cloneNode(true) as HTMLElement;
  for (const annotation of clone.querySelectorAll('rt, rp'))
    {annotation.remove();}
  for (const br of clone.querySelectorAll('br')) {br.replaceWith('\n');}
  return clone.textContent || '';
}

export function getLessonsSentence(
  element: Element,
  range: NodeRange,
  fallback: string
): string {
  const caption = element.closest<HTMLElement>(
    `${OVERLAID_CAPTION_SELECTOR}, .ytp-caption-window-container, .libjass-subs .libjass-wrapper`
  );
  const captionText = caption ? getCaptionText(caption) : undefined;
  if (captionText?.trim()) {
    return captionText.replace(/\s*\r?\n\s*/g, ' ').trim();
  }

  const { node, start } = range;
  if (node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement) {
    const lineStart = node.value.lastIndexOf('\n', start - 1) + 1;
    const lineEnd = node.value.indexOf('\n', start);
    return (
      sentenceAt(
        node.value.slice(lineStart, lineEnd < 0 ? undefined : lineEnd),
        start - lineStart
      ) || fallback
    );
  }

  const ruby = node.parentElement?.closest('rt')?.closest('ruby');
  const anchor = ruby || node;
  const scope = getInlineScope(anchor);
  let text = '';
  let offset = -1;

  // Read the surrounding visible inline text independently of the short lookup
  // and flashcard contexts. A block or hard line break bounds the sentence.
  const walker = document.createTreeWalker(
    scope,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
    {
      acceptNode(candidate) {
        if (
          candidate instanceof Element &&
          candidate.matches('rt, rp, script, style')
        ) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      },
    }
  );

  let precedingBlock: Element | undefined;
  for (let current = walker.nextNode(); current; current = walker.nextNode()) {
    if (precedingBlock?.contains(current)) {
      continue;
    }
    precedingBlock = undefined;

    if (
      current instanceof Element &&
      ((current.tagName === 'BR' &&
        current.checkVisibility({ visibilityProperty: true })) ||
        isBlockBoundary(current))
    ) {
      if (offset >= 0) {
        break;
      }
      text = '';
      if (!current.contains(anchor)) {
        precedingBlock = current;
      }
      continue;
    }

    if (current === anchor) {
      offset = text.length + (ruby ? 0 : start);
    }
    if (!isVisibleTextNode(current)) {
      continue;
    }

    const whitespace = current.parentElement
      ? getComputedStyle(current.parentElement).whiteSpace
      : '';
    const collapseBreaks =
      !whitespace || whitespace === 'normal' || whitespace === 'nowrap';
    text += collapseBreaks
      ? current.data.replace(/[\r\n\t]/g, ' ')
      : current.data;
    if (offset === -1) {
      text = text.slice(-maxSentenceLength);
    } else if (text.length - offset >= maxSentenceLength) {
      text = text.slice(0, offset + maxSentenceLength);
      break;
    }
  }

  return sentenceAt(text, offset) || fallback;
}
