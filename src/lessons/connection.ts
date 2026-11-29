import { Client, UserError } from '@liphium/neoroute-ts';
import browser from 'webextension-polyfill';

import {
  type CaptureResponseWire,
  fromCaptureResponseWire,
  toCaptureRequestWire,
} from './generated/models';

export const defaultLessonsOrigin = 'https://reviews.liphium.dev';
export const lessonsConnectionKey = 'lessonsConnection';

export type LessonsConnection = {
  origin: string;
  token: string;
  username: string;
};

export function parseLessonsOrigin(value: string): string {
  const url = new URL(value.trim());
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (
    (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      'Enter the Lessons site origin. Use HTTPS outside localhost.'
    );
  }

  return url.origin;
}

export async function getLessonsConnection(): Promise<
  LessonsConnection | undefined
> {
  const stored = await browser.storage.local.get(lessonsConnectionKey);
  const value = stored[lessonsConnectionKey];
  if (
    value &&
    typeof value === 'object' &&
    'origin' in value &&
    typeof value.origin === 'string' &&
    'token' in value &&
    typeof value.token === 'string' &&
    'username' in value &&
    typeof value.username === 'string'
  ) {
    return {
      origin: value.origin,
      token: value.token,
      username: value.username,
    };
  }

  return undefined;
}

function createClient({ origin, token }: LessonsConnection): Client {
  const url = new URL('/api/lessons/neo', parseLessonsOrigin(origin));
  const client = new Client({
    errorHandler: (error) => error.message,
    requestTimeout: 15000,
  });
  client.setSendFunc(async (data) => {
    const response = await fetch(url, {
      method: 'POST',
      body: new Uint8Array(data),
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/octet-stream',
      },
      credentials: 'omit',
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
    });
    if (response.status === 401) {
      throw new Error('Sign in to Lessons again in extension settings.');
    }
    if (!response.ok) {
      throw new Error(`Lessons API returned HTTP ${response.status}.`);
    }

    client.handle(new Uint8Array(await response.arrayBuffer()));
  });

  return client;
}

export async function checkLessonsConnection(connection: LessonsConnection) {
  const result = await createClient(connection).sendNoRequest('list');
  if (result instanceof UserError) {throw new Error(result.message);}
}

export async function saveLessonsSentence(text: string) {
  const sentence = text.replace(/\s*[\r\n]+\s*/g, ' ').trim();
  if (!sentence || new TextEncoder().encode(sentence).length > 16384) {
    throw new Error('Enter one sentence of at most 16 KB.');
  }

  const connection = await getLessonsConnection();
  if (!connection) {
    throw new Error('Connect your Lessons account in extension settings.');
  }

  const result = await createClient(connection).send<
    ReturnType<typeof toCaptureRequestWire>,
    CaptureResponseWire
  >('capture', toCaptureRequestWire({ text: sentence }));
  if (result instanceof UserError) {throw new Error(result.message);}
  if (fromCaptureResponseWire(result).sentences.length !== 1) {
    throw new Error('Lessons returned an unexpected capture response.');
  }
}
