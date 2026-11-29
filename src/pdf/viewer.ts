import { mimeHandler } from '../common/pdf-reader';

import './viewer.css';

type ViewerWindow = Window & {
  PDFViewerApplication?: {
    initializedPromise: Promise<void>;
    open(options: { data: ArrayBuffer; filename?: string }): Promise<void>;
  };
  PDFViewerApplicationOptions?: { set(name: string, value: string): void };
};

document.addEventListener(
  'webviewerloaded',
  (event) => {
    const { source } = (event as CustomEvent<{ source: ViewerWindow }>).detail;
    if (source !== window) {return;}

    source.PDFViewerApplicationOptions?.set('defaultUrl', '');
    const viewer = source.PDFViewerApplication;
    if (viewer) {void openStream(viewer);}
  },
  { once: true }
);

async function openStream(
  viewer: NonNullable<ViewerWindow['PDFViewerApplication']>
) {
  const stream = await mimeHandler?.getStreamInfo().catch(() => undefined);
  if (!stream) {return;}

  try {
    const response = await fetch(stream.streamUrl);
    if (!response.ok) {throw new Error('Could not read PDF');}

    const data = await response.arrayBuffer();
    const filename = new URL(stream.originalUrl).pathname.split('/').at(-1);
    await viewer.initializedPromise;
    await viewer.open({
      data,
      filename: filename ? decodeURIComponent(filename) : undefined,
    });
  } catch {
    await mimeHandler?.abortAndFallbackToNativeHandler().catch(() => {});
  }
}
