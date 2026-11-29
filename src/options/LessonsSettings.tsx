import { useEffect, useState } from 'preact/hooks';
import browser from 'webextension-polyfill';

import {
  checkLessonsConnection,
  defaultLessonsOrigin,
  getLessonsConnection,
  lessonsConnectionKey,
  parseLessonsOrigin,
} from '../lessons/connection';

import { SectionHeading } from './SectionHeading';

export function LessonsSettings() {
  const [origin, setOrigin] = useState(defaultLessonsOrigin);
  const [username, setUsername] = useState('');
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState('');

  useEffect(() => {
    void getLessonsConnection()
      .then((connection) => {
        if (connection) {
          setOrigin(connection.origin);
          setUsername(connection.username);
        }
      })
      .catch(() => setMessage('Could not read Lessons settings.'))
      .finally(() => setBusy(false));
  }, []);

  async function signIn() {
    setBusy(true);
    setMessage('');

    try {
      const site = parseLessonsOrigin(origin);
      const url = new URL(site);
      const pattern = `${url.protocol}//${url.hostname}/*`;
      if (!(await browser.permissions.request({ origins: [pattern] }))) {
        throw new Error(
          'Allow access to the Lessons site to connect your account.'
        );
      }

      const tabs = await browser.tabs.query({ url: pattern });
      let existingTab: number | undefined;
      for (const tab of tabs) {
        if (
          tab.id === undefined ||
          !tab.url ||
          new URL(tab.url).origin !== site
        ) {
          continue;
        }

        existingTab ??= tab.id;

        const session = await browser.tabs
          .sendMessage(
            tab.id,
            { type: 'lessonsReadSession', origin: site },
            { frameId: 0 }
          )
          .catch(() => null);
        if (
          !session ||
          typeof session !== 'object' ||
          !('token' in session) ||
          typeof session.token !== 'string' ||
          !('username' in session) ||
          typeof session.username !== 'string'
        ) {
          continue;
        }

        const connection = {
          origin: site,
          token: session.token,
          username: session.username,
        };
        await checkLessonsConnection(connection);
        await browser.storage.local.set({ [lessonsConnectionKey]: connection });
        setUsername(connection.username);
        return;
      }

      if (existingTab !== undefined) {
        const tab = await browser.tabs.update(existingTab, { active: true });
        if (tab.windowId !== undefined) {
          await browser.windows.update(tab.windowId, { focused: true });
        }
      } else {
        await browser.tabs.create({ url: site });
      }
      setMessage(
        'Sign in or reload the Lessons tab, then return here and click Connect.'
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    setBusy(true);
    setMessage('');

    try {
      await browser.storage.local.remove(lessonsConnectionKey);
      setUsername('');
    } catch {
      setMessage('Could not disconnect from Lessons.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <SectionHeading>Lessons</SectionHeading>
      <div class="flex flex-col items-start gap-2 py-4">
        {username ? (
          <>
            <p>Connected as {username}</p>
            <button type="button" disabled={busy} onClick={() => void signIn()}>
              Reconnect
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void disconnect()}
            >
              Disconnect
            </button>
          </>
        ) : (
          <>
            <label for="lessons-origin">Lessons site</label>
            <input
              id="lessons-origin"
              type="url"
              value={origin}
              disabled={busy}
              onInput={(event) => setOrigin(event.currentTarget.value)}
            />
            <button type="button" disabled={busy} onClick={() => void signIn()}>
              Connect
            </button>
          </>
        )}
        {message && <p role="status">{message}</p>}
      </div>
    </>
  );
}
