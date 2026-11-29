import browser from 'webextension-polyfill';

export const pdfMediaType = 'application/pdf';
export const pdfReaderPage = 'pdfjs/web/viewer.html';

export function isPdfReaderURL(url: string | undefined): boolean {
  return (
    !!url && url.split(/[?#]/, 1)[0] === browser.runtime.getURL(pdfReaderPage)
  );
}

export const mimeHandler = (
  browser as typeof browser & {
    mimeHandler?: {
      getStreamInfo(): Promise<{ originalUrl: string; streamUrl: string }>;
      abortAndFallbackToNativeHandler(): Promise<void>;
      getMimeHandlerOptions(type: string): Promise<{ enabled: boolean }>;
      setMimeHandlerOptions(
        type: string,
        options: { enabled: boolean }
      ): Promise<void>;
    };
  }
).mimeHandler;
