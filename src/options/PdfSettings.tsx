import { useEffect, useState } from 'preact/hooks';
import browser from 'webextension-polyfill';

import { mimeHandler, pdfMediaType, pdfReaderPage } from '../common/pdf-reader';

import { SectionHeading } from './SectionHeading';

export function PdfSettings() {
  const [enabled, setEnabled] = useState<boolean>();
  const [error, setError] = useState('');

  useEffect(() => {
    void mimeHandler
      ?.getMimeHandlerOptions(pdfMediaType)
      .then((options) => setEnabled(options.enabled))
      .catch(() => {});
  }, []);

  async function change(value: boolean) {
    if (!mimeHandler) {return;}

    setError('');
    try {
      await mimeHandler.setMimeHandlerOptions(pdfMediaType, { enabled: value });
      setEnabled(value);
    } catch {
      setError('Could not change the default PDF viewer.');
    }
  }

  return (
    <>
      <SectionHeading>PDF reader</SectionHeading>
      <div class="flex flex-col items-start gap-2 py-4">
        <a
          href={browser.runtime.getURL(pdfReaderPage)}
          target="_blank"
          rel="noreferrer"
        >
          Open a PDF with 10ten
        </a>
        {enabled !== undefined && (
          <label>
            <input
              type="checkbox"
              checked={enabled}
              onChange={(event) => void change(event.currentTarget.checked)}
            />
            {' Open PDFs in 10ten by default'}
          </label>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
    </>
  );
}
