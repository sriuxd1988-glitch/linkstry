import { CatalogCategory, CatalogTool } from './types';

/**
 * PDF Tools: everything runs in the browser (pdf-lib for editing, pdf.js for rendering), so files are never
 * uploaded. All tools share the "pdf" widget, configured with processorConfig.pdfMode.
 */

const PRIVACY = 'Your PDF never leaves your device - it is processed by your browser and nothing is uploaded, so it is safe for contracts, invoices and other private documents.';
const REPORT = '/samples/sample-report.pdf';
const INVOICE = '/samples/sample-invoice.pdf';
const LIMITS = 'Files up to 100 MB. Very large or complex PDFs may take a while on older phones.';
const PROTECTED = 'Password-protected PDFs cannot be edited - remove the password first.';

const pdfTool = (t: Omit<CatalogTool, 'type' | 'processorConfig'> & { pdfMode: string }): CatalogTool => {
  const { pdfMode, ...rest } = t;
  return { ...rest, type: 'DATA', processorConfig: { widget: 'pdf', pdfMode } };
};

export const pdfCatalog: CatalogCategory = {
  category: 'pdf-tools',
  tools: [
    pdfTool({
      name: 'Merge PDF',
      slug: 'merge-pdf',
      pdfMode: 'merge',
      featured: true,
      shortDesc: 'Combine several PDF files into one, in the order you choose',
      longDesc: 'Join two or more PDFs into a single file. Put them in the right order, then download the merged PDF - free, with no watermark, no sign-up and no upload.',
      guide: {
        howItWorks: [
          'Each PDF is opened in your browser with pdf-lib, an open-source PDF library.',
          'The pages of every file are copied, in the order shown, into one new document. Page sizes, text, links inside pages and images are kept exactly as they were.',
          'The merged file is created on your device and downloaded straight away.',
        ],
        requirements: ['Two or more PDF files.', LIMITS],
        tips: ['Use the arrows to change the order before merging.', 'To merge only some pages, use Split PDF\'s "extract pages" first, then merge the results.', 'Merging scans? Compress the result afterwards to keep the file small.'],
        limitations: [PROTECTED, 'Bookmarks (outlines) and form fields from the original files are not carried over.'],
        privacy: PRIVACY,
        examples: [{ label: 'Report + invoice', input: { samples: [REPORT, INVOICE] } }],
      },
      faqs: [
        { q: 'How do I combine PDF files into one?', a: 'Add the PDFs here, put them in order with the arrows and click "Merge PDFs". The combined file downloads immediately.' },
        { q: 'Is there a limit to how many PDFs I can merge?', a: 'No fixed limit - each file can be up to 100 MB. Very large merges depend on your device\'s memory.' },
        { q: 'Are my files uploaded?', a: 'No. The merge happens entirely in your browser, so your documents stay on your device.' },
      ],
    }),
    pdfTool({
      name: 'Split PDF',
      slug: 'split-pdf',
      pdfMode: 'split',
      featured: true,
      shortDesc: 'Split a PDF into single pages, page ranges or extract pages',
      longDesc: 'Split a PDF into one file per page, a file every N pages, one file per range (1-3, 4-7) - or extract chosen pages into a new PDF. Download each file or everything as a ZIP.',
      guide: {
        howItWorks: [
          'The PDF is opened in your browser and its pages are shown as thumbnails so you can see what you are splitting.',
          'Depending on the option you pick, the pages are copied into one or more new PDFs.',
          'Download the files one by one, or all together as a ZIP.',
        ],
        requirements: ['One PDF file.', LIMITS],
        tips: ['Ranges are comma separated: "1-3, 4-6, 7-" makes three files; "7-" means page 7 to the end.', '"Extract pages" keeps pages in the order you type them, so "5, 1" puts page 5 first.'],
        limitations: [PROTECTED],
        privacy: PRIVACY,
        examples: [
          { label: 'Every page separately', input: { samples: [REPORT], split: { mode: 'each' } } },
          { label: 'Ranges 1-2 and 3-5', input: { samples: [REPORT], split: { mode: 'ranges', ranges: '1-2, 3-5' } } },
          { label: 'Extract pages 2 and 4', input: { samples: [REPORT], split: { mode: 'extract', ranges: '2, 4' } } },
        ],
      },
      faqs: [
        { q: 'How do I split a PDF into separate pages?', a: 'Open the PDF, keep "One PDF per page" selected and click "Split PDF". Download each page, or all of them as a ZIP.' },
        { q: 'How do I extract a few pages from a PDF?', a: 'Choose "Extract pages into one PDF" and type the pages, for example 2, 5-7. You get a single new PDF with just those pages.' },
      ],
    }),
    pdfTool({
      name: 'Rotate PDF',
      slug: 'rotate-pdf',
      pdfMode: 'rotate',
      shortDesc: 'Rotate all pages or single pages of a PDF and save it',
      longDesc: 'Fix sideways or upside-down pages: rotate the whole PDF left or right, or click individual pages to rotate them, then download the corrected file.',
      guide: {
        howItWorks: ['Page thumbnails show how each page will look.', 'Clicking a page turns it 90° clockwise; the buttons rotate every page at once.', 'Saving writes the new rotation into the PDF - the page content itself is not re-rendered, so quality is unchanged.'],
        requirements: ['One PDF file.', LIMITS],
        tips: ['Scanned documents often have a few sideways pages - click just those.', 'Rotation is saved permanently, so the PDF opens the right way in every viewer.'],
        limitations: [PROTECTED],
        privacy: PRIVACY,
        examples: [{ label: 'Sample report', input: { samples: [REPORT] } }],
      },
      faqs: [
        { q: 'How do I rotate one page in a PDF?', a: 'Open the PDF and click that page\'s thumbnail - each click turns it 90° clockwise. Then save the PDF.' },
        { q: 'Does rotating reduce quality?', a: 'No. Only the page\'s rotation setting changes; text and images are not re-compressed.' },
      ],
    }),
    pdfTool({
      name: 'Remove PDF Pages',
      slug: 'remove-pdf-pages',
      pdfMode: 'remove',
      shortDesc: 'Delete pages from a PDF',
      longDesc: 'Click the pages you do not need - blank pages, ads, old sections - and download the PDF without them.',
      guide: {
        howItWorks: ['Every page is shown as a thumbnail; click one to mark it for removal (click again to keep it).', 'Saving copies only the pages you kept into a new PDF.'],
        requirements: ['One PDF file.', LIMITS],
        tips: ['To keep only a few pages instead, use Split PDF\'s "Extract pages".', 'Use Organize PDF to delete, reorder and rotate pages in one go.'],
        limitations: [PROTECTED],
        privacy: PRIVACY,
        examples: [{ label: 'Sample report', input: { samples: [REPORT] } }],
      },
      faqs: [
        { q: 'How do I delete a page from a PDF?', a: 'Open the PDF, click the page thumbnails you want gone (they turn red), then click "Remove selected pages" and download the result.' },
        { q: 'Can I get a removed page back?', a: 'Your original file is never changed. Keep it, or click Reset before saving.' },
      ],
    }),
    pdfTool({
      name: 'Organize PDF',
      slug: 'organize-pdf',
      pdfMode: 'organize',
      shortDesc: 'Reorder, rotate and delete PDF pages visually',
      longDesc: 'Drag and drop pages to put them in a new order, rotate or delete pages, and save the reorganised PDF - all with page previews.',
      guide: {
        howItWorks: ['Pages appear as thumbnails. Drag a page to a new position, or use the arrow buttons under it.', 'Each page also has rotate and delete buttons.', 'Saving builds a new PDF with the pages in your order.'],
        requirements: ['One PDF file.', LIMITS],
        tips: ['On phones, use the arrow buttons instead of dragging.', 'Reset puts everything back as it was.'],
        limitations: [PROTECTED],
        privacy: PRIVACY,
        examples: [{ label: 'Sample report', input: { samples: [REPORT] } }],
      },
      faqs: [
        { q: 'How do I change the page order of a PDF?', a: 'Open it here and drag the page thumbnails into the order you want (or use the arrows), then click "Save new PDF".' },
      ],
    }),
    pdfTool({
      name: 'PDF to JPG',
      slug: 'pdf-to-jpg',
      pdfMode: 'to-images',
      featured: true,
      shortDesc: 'Convert PDF pages to JPG or PNG images',
      longDesc: 'Turn every page of a PDF - or just the pages you choose - into JPG or PNG images at screen, standard or print resolution. Download single images or a ZIP.',
      guide: {
        howItWorks: [
          'Mozilla\'s pdf.js (the PDF viewer built into Firefox) draws each page onto a canvas in your browser, at the resolution you pick.',
          'Each page is saved as a JPG or PNG image.',
          'Download images one by one or all together as a ZIP.',
        ],
        requirements: ['One PDF file.', LIMITS],
        tips: ['150 dpi is good for screens and sharing; 300 dpi for printing.', 'PNG keeps text perfectly sharp; JPG makes much smaller files for photos and scans.'],
        limitations: [PROTECTED, 'Very high resolution on long documents creates large files and can be slow.'],
        privacy: PRIVACY,
        examples: [
          { label: 'All pages as JPG', input: { samples: [REPORT] } },
          { label: 'Page 1 as PNG, 300 dpi', input: { samples: [INVOICE], img: { format: 'png', dpi: 300, ranges: '1' } } },
        ],
      },
      faqs: [
        { q: 'How do I convert a PDF to JPG?', a: 'Open the PDF, choose JPG and a resolution, and click "Convert to images". Each page becomes a picture you can download, or get all pages in a ZIP.' },
        { q: 'What resolution should I choose?', a: '72 dpi for quick previews, 150 dpi for most uses, 300 dpi for printing or zooming in on detail.' },
      ],
    }),
    pdfTool({
      name: 'JPG to PDF',
      slug: 'jpg-to-pdf',
      pdfMode: 'from-images',
      featured: true,
      shortDesc: 'Convert JPG, PNG and WebP images to a PDF',
      longDesc: 'Turn photos, scans and screenshots into one PDF: put the images in order, choose A4, Letter or the image\'s own size, portrait or landscape and a margin, and download.',
      guide: {
        howItWorks: ['Each image becomes one page, in the order shown.', 'Images are scaled to fit the page size you choose, keeping their proportions; with "Same as each image" every page matches its picture exactly.', 'JPG and PNG images are embedded without re-compression; WebP images are converted to JPG first, because PDFs cannot store WebP.'],
        requirements: ['One or more JPG, PNG or WebP images.', LIMITS],
        tips: ['Automatic orientation turns pages landscape for wide images.', 'Compress very large photos first with Image Compressor for a smaller PDF.'],
        limitations: ['HEIC photos from iPhones need converting to JPG first (or set the camera to "Most Compatible").'],
        privacy: PRIVACY,
        examples: [{ label: 'Photo + logo', input: { samples: ['/samples/sample-photo.jpg', '/samples/sample-logo.png'] } }],
      },
      faqs: [
        { q: 'How do I convert pictures to a PDF?', a: 'Add your images, arrange them with the arrows, pick a page size and click "Create PDF". Each image becomes a page.' },
        { q: 'Will my images lose quality?', a: 'No. JPG and PNG files are placed into the PDF as they are, without re-compression.' },
      ],
    }),
    pdfTool({
      name: 'Compress PDF',
      slug: 'compress-pdf',
      pdfMode: 'compress',
      featured: true,
      shortDesc: 'Make a PDF file smaller for email and upload limits',
      longDesc: 'Reduce PDF file size - often by 50-90% for scans and image-heavy documents - with three compression levels and an optional grayscale mode. Free, private and in your browser.',
      guide: {
        howItWorks: [
          'Each page is drawn by pdf.js at a lower resolution (150, 110 or 72 dpi) and saved as a JPEG image.',
          'The images are put back together into a new PDF with the original page sizes.',
          'If the result is not smaller than your file, you get the original back with an explanation.',
        ],
        requirements: ['One PDF file.', LIMITS],
        tips: ['Scans and photo-heavy PDFs shrink the most.', 'Grayscale saves a lot more for black-and-white documents.', 'Need to hit a limit like 1 MB? Start with Recommended, then try Strong.'],
        limitations: [
          'Pages become images, so text can no longer be selected or searched (run OCR again if you need it) and links stop working.',
          'Text-only PDFs are usually already small; compressing them may not help.',
          PROTECTED,
        ],
        privacy: PRIVACY,
        examples: [
          { label: 'Scanned photos (recommended)', input: { samples: ['/samples/sample-scan.pdf'] } },
          { label: 'Strong + grayscale', input: { samples: ['/samples/sample-scan.pdf'], compress: { level: 'strong', grayscale: true } } },
        ],
      },
      faqs: [
        { q: 'How do I reduce the size of a PDF?', a: 'Open it here, choose a compression level and click "Compress PDF". Scanned and image-heavy PDFs typically shrink by half or more.' },
        { q: 'Why can I not select text after compressing?', a: 'This method turns each page into an image, which is what makes it shrink so much. Keep your original if you need selectable text.' },
        { q: 'Is it safe to compress confidential PDFs here?', a: 'Yes - compression happens in your browser and the file is never uploaded.' },
      ],
    }),
    pdfTool({
      name: 'PDF to Text',
      slug: 'pdf-to-text',
      pdfMode: 'to-text',
      shortDesc: 'Extract the text from a PDF',
      longDesc: 'Pull all the text out of a PDF, page by page, to copy into a document or save as a .txt file - with markers showing where each page starts.',
      guide: {
        howItWorks: ['pdf.js reads the text stored in each page, in reading order.', 'Line breaks are added where the text moves to a new line, and pages are separated.', 'Copy the text or download it as a .txt file.'],
        requirements: ['A PDF that contains real text (most PDFs made from documents do).'],
        tips: ['Scanned PDFs contain pictures of text, not text - convert a page with PDF to JPG, then use Image OCR.', 'Multi-column layouts may come out column by column.'],
        limitations: ['Tables lose their layout.', PROTECTED],
        privacy: PRIVACY,
        examples: [{ label: 'Sample report', input: { samples: [REPORT] } }],
      },
      faqs: [
        { q: 'How do I copy text from a PDF?', a: 'Open it here and click "Extract text". All the text appears below, ready to copy or download.' },
        { q: 'Why is no text found?', a: 'The PDF is probably a scan, which stores pages as images. Use PDF to JPG and then Image OCR to recognise the text.' },
      ],
    }),
    pdfTool({
      name: 'Add Page Numbers to PDF',
      slug: 'add-page-numbers-pdf',
      pdfMode: 'page-numbers',
      shortDesc: 'Number the pages of a PDF',
      longDesc: 'Add page numbers to a PDF in any corner or the centre, top or bottom, with your own format ("Page 3 of 10", "- 3 -"), starting number and the option to skip a cover page.',
      guide: {
        howItWorks: ['The numbers are drawn onto each page in a standard font at the position you choose.', '{n} becomes the page number and {total} the number of pages; the first number can be anything.'],
        requirements: ['One PDF file.'],
        tips: ['Tick "Skip the first page" for a cover; numbering then starts on page 2.', 'Bottom centre or bottom right are the most common positions.'],
        limitations: ['Numbers are added on top of the page and may overlap existing text in the margin.', PROTECTED],
        privacy: PRIVACY,
        examples: [
          { label: 'Page X of Y', input: { samples: [REPORT] } },
          { label: 'Skip cover, bottom right', input: { samples: [REPORT], numbers: { position: 'bottom-right', format: '{n}', skipFirst: true } } },
        ],
      },
      faqs: [{ q: 'How do I add page numbers to a PDF?', a: 'Open the PDF, choose where the numbers go and their format, and click "Add page numbers".' }],
    }),
    pdfTool({
      name: 'Watermark PDF',
      slug: 'watermark-pdf',
      pdfMode: 'watermark',
      shortDesc: 'Stamp text like CONFIDENTIAL or DRAFT across PDF pages',
      longDesc: 'Add a text watermark - CONFIDENTIAL, DRAFT, COPY, your company name - to every page of a PDF, with your choice of colour, size, transparency and angle.',
      guide: {
        howItWorks: ['The text is drawn in bold across the centre of every page, at the angle and transparency you choose.', 'Page content stays fully readable underneath.'],
        requirements: ['One PDF file and the watermark text.'],
        tips: ['20-30% opacity marks a document clearly without hiding the content.', 'A diagonal watermark is harder to crop out than a horizontal one.'],
        limitations: ['A visible watermark discourages copying but does not prevent it - anyone can still print or screenshot the file.', PROTECTED],
        privacy: PRIVACY,
        examples: [
          { label: 'CONFIDENTIAL', input: { samples: [INVOICE] } },
          { label: 'Grey DRAFT, horizontal', input: { samples: [REPORT], mark: { text: 'DRAFT', color: '#6b7280', angle: 0, opacity: 0.15, size: 90 } } },
        ],
      },
      faqs: [{ q: 'How do I watermark a PDF?', a: 'Open the PDF, type your text, choose the look and click "Add watermark". Every page gets the stamp.' }],
    }),
  ],
};
