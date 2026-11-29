import browser from 'webextension-polyfill';
import type { Runtime } from 'webextension-polyfill';

export function isLessonsSignInRequest(
  request: unknown
): request is { type: 'lessonsReadSession'; origin: string } {
  return (
    typeof request === 'object' &&
    request !== null &&
    'type' in request &&
    request.type === 'lessonsReadSession' &&
    'origin' in request &&
    typeof request.origin === 'string'
  );
}

export function readLessonsSession(
  origin: string,
  sender: Runtime.MessageSender
) {
  if (
    sender.id !== browser.runtime.id ||
    sender.url !== browser.runtime.getURL('options.html') ||
    window.top !== window ||
    location.origin !== origin
  ) {
    return null;
  }

  const token = localStorage.getItem('token');
  const username = localStorage.getItem('username');
  return token?.length === 64 && username ? { token, username } : null;
}
