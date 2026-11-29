# PDF.js viewer

The viewer files come from Mozilla’s [PDF.js 6.5.438 generic release](https://github.com/mozilla/pdf.js/releases/tag/v6.5.438).
They are licensed under Apache 2.0. The build includes the upstream license and uses shared PDF.js assets from the matching `pdfjs-dist` dependency.

Keep the version of these files and `pdfjs-dist` in sync. The build adds 10ten’s scripts to the upstream HTML and allows its dictionary popup to apply inline styles.
