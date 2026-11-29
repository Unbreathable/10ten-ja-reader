import browser from 'webextension-polyfill';

import { html } from '../../utils/builder';

import styles from './lessons-dialog.css?inline';

let active:
  | { host: HTMLElement; dialog: HTMLDialogElement; cancel: HTMLButtonElement }
  | undefined;

export function isLessonsDialogOpen(): boolean {
  return !!(active?.host.isConnected && active.dialog.open);
}

export function handleLessonsDialogKeyDown(event: KeyboardEvent): boolean {
  if (!active || !isLessonsDialogOpen()) {
    return false;
  }

  if (event.key === 'Escape' && !event.isComposing) {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!active.cancel.disabled) {
      active.dialog.close();
    }
  }

  return true;
}

export function closeLessonsDialog() {
  active?.host.remove();
  active = undefined;
}

export function showLessonsDialog(sentence: string) {
  closeLessonsDialog();

  const host = html('div', { id: 'tenten-ja-lessons-dialog' });
  const root = host.attachShadow({ mode: 'closed' });
  const title = html('h2', { id: 'title' }, 'Save to Lessons');
  const text = html('textarea', {
    'aria-label': 'Sentence',
    lang: 'ja',
    required: '',
    rows: '3',
  });
  text.value = sentence;
  const feedback = html('p', { role: 'status' });
  const save = html('button', { type: 'submit', class: 'primary' }, 'Save');
  const cancel = html('button', { type: 'button' }, 'Cancel');
  const settings = html(
    'button',
    { type: 'button', hidden: '' },
    'Open settings'
  );
  const form = html(
    'form',
    undefined,
    text,
    feedback,
    html('div', { class: 'actions' }, save, settings, cancel)
  );
  const dialog = html('dialog', { 'aria-labelledby': 'title' }, title, form);

  text.addEventListener('input', () => {
    save.disabled = !text.value.trim();
  });
  cancel.addEventListener('click', () => dialog.close());
  settings.addEventListener('click', () => {
    void browser.runtime.sendMessage({ type: 'options' }).catch(() => {
      feedback.textContent = 'Open the extension settings to connect Lessons.';
    });
  });
  dialog.addEventListener('close', () => {
    if (active?.host === host) {
      closeLessonsDialog();
    }
  });
  dialog.addEventListener('keydown', (event) => event.stopPropagation());
  dialog.addEventListener('cancel', (event) => {
    if (cancel.disabled) {
      event.preventDefault();
    }
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (save.disabled || !text.value.trim()) {
      return;
    }

    save.disabled = text.disabled = cancel.disabled = true;
    settings.hidden = true;
    feedback.textContent = 'Saving…';

    try {
      const result = await browser.runtime.sendMessage({
        type: 'lessonsSave',
        text: text.value.trim(),
      });
      if (
        !result ||
        typeof result !== 'object' ||
        !('saved' in result) ||
        result.saved !== true
      ) {
        const message =
          result &&
          typeof result === 'object' &&
          'error' in result &&
          typeof result.error === 'string'
            ? result.error
            : 'Could not save to Lessons.';
        throw new Error(message);
      }

      feedback.textContent = 'Saved to Lessons.';
      save.hidden = true;
      cancel.textContent = 'Done';
      cancel.disabled = false;
      cancel.focus();
    } catch (error) {
      feedback.textContent =
        error instanceof Error ? error.message : String(error);
      settings.hidden = false;
      save.disabled = text.disabled = cancel.disabled = false;
    }
  });

  root.append(html('style', undefined, styles), dialog);
  (document.fullscreenElement || document.documentElement).append(host);
  active = { host, dialog, cancel };
  dialog.showModal();
  text.focus();
}
