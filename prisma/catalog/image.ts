import { CatalogCategory, CatalogTool, checkbox, field, select, when } from './types';

/**
 * Image Tools category: 12 tools, each with a full guide, sample-image examples and FAQs.
 * Everything runs in the browser on a <canvas> (module "image").
 */

const m = 'image';
const PRIVACY = 'Your image never leaves your device - it is processed by your browser and nothing is uploaded.';
const SAMPLES = {
  photo: '/samples/sample-photo.jpg',
  webp: '/samples/sample-photo.webp',
  logo: '/samples/sample-logo.png',
  text: '/samples/sample-text.png',
  qrLink: '/samples/sample-qr-link.png',
  qrWifi: '/samples/sample-qr-wifi.png',
  qrContact: '/samples/sample-qr-contact.png',
};

const outputFormat = select('format', 'Save as', [['same', 'Same as original'], ['jpeg', 'JPG'], ['png', 'PNG'], ['webp', 'WebP']]);
const qualitySlider = (fallback = 0.92) => ({ key: 'quality', type: 'range', label: 'Quality', min: 0.1, max: 1, step: 0.05, unit: '%', default: fallback });

const BATCH_FAQ = { q: 'Can I process several images at once?', a: 'Yes. Select or drop up to 20 images together. The same settings are applied to each one, and you can download them one by one or all together as a ZIP file.' };

const FORMAT_NAMES = { jpeg: 'JPG', png: 'PNG', webp: 'WEBP' } as const;
const MIME = { jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' } as const;

const FORMAT_FACTS: Record<keyof typeof MIME, string> = {
  jpeg: 'JPG (JPEG) uses lossy compression tuned for photos: small files, no transparency, and some detail is lost at lower quality.',
  png: 'PNG is lossless and supports transparency - perfect for logos, screenshots and graphics, but photos become large files.',
  webp: 'WebP is a modern Google format with both lossy and lossless modes and transparency, typically 25-35% smaller than JPG or PNG. All current browsers support it.',
};

function converterTool(from: keyof typeof MIME, to: keyof typeof MIME, sample: string, why: string): CatalogTool {
  const a = FORMAT_NAMES[from], b = FORMAT_NAMES[to];
  return {
    name: `${a} To ${b}`,
    slug: `${a.toLowerCase()}-to-${b.toLowerCase()}`,
    shortDesc: `Convert ${a} images to ${b}`,
    longDesc: `Convert ${a} images to ${b} format right in your browser - nothing is uploaded. ${why}`,
    type: 'IMAGE',
    processorConfig: {
      module: m,
      runLabel: `Convert to ${b}`,
      batch: true,
      accept: `${MIME[from]},image/*`,
      acceptLabel: `${a} image`,
      downloadSuffix: 'converted',
      defaults: { format: to, expected: MIME[from] },
      options:
        to === 'png'
          ? []
          : [qualitySlider(to === 'webp' ? 0.85 : 0.92), ...(to === 'jpeg' ? [field('background', 'Background for transparent areas', 'color', { default: '#ffffff' })] : [])],
    },
    guide: {
      howItWorks: [
        `Your ${a} file is decoded by the browser into raw pixels.`,
        'The pixels are drawn onto an invisible canvas at full size.',
        `The canvas is saved as ${b}${to === 'png' ? ' (lossless - every pixel is kept exactly)' : ' at the quality you choose'}.`,
        to === 'jpeg'
          ? 'Transparent areas are filled with the background colour you pick, because JPG cannot store transparency.'
          : 'We also check whether the image has transparency and tell you how it was handled.',
      ],
      requirements: [`A ${a} image (other image types are accepted too - you will be told).`, 'A modern browser. Image size up to 25 MB / 50 megapixels.'],
      tips: [FORMAT_FACTS[from], FORMAT_FACTS[to]],
      limitations: [
        'Metadata such as camera details (EXIF), GPS location and colour profiles is not copied to the new file - handy for privacy, but note it.',
        ...(from === 'jpeg' && to === 'png' ? ['Converting JPG to PNG does not restore detail JPG compression already removed; it only stops further loss.'] : []),
      ],
      privacy: PRIVACY,
      examples: [{ label: `Sample ${a}`, input: { sampleImage: sample } }],
    },
    faqs: [
      BATCH_FAQ,
      { q: `Will converting ${a} to ${b} reduce quality?`, a: to === 'png' ? 'No. PNG is lossless, so the converted image looks exactly like the original. The file may be larger.' : `${b} is lossy, so very fine detail can change slightly. At quality 85-92% the difference is invisible for almost all images.` },
      { q: 'Is my image uploaded to a server?', a: 'No. The conversion runs entirely in your browser using the HTML canvas, so the image never leaves your device.' },
    ],
  };
}

export const imageCatalog: CatalogCategory = {
  category: 'image-tools',
  tools: [
    // 1. Image Compressor
    {
      name: 'Image Compressor',
      slug: 'image-compressor',
      shortDesc: 'Make images smaller - by quality or to an exact target size',
      longDesc:
        'Reduce the file size of JPG, PNG and WebP images in your browser. Choose a quality, or enter a target size (like 200 KB) and the best quality that fits is found automatically.',
      type: 'IMAGE',
      featured: true,
      processorConfig: {
        module: m,
        runLabel: 'Compress',
        batch: true,
        downloadSuffix: 'compressed',
        options: [
          select('mode', 'Compress by', [['quality', 'Quality setting'], ['size', 'Target file size']]),
          when(qualitySlider(0.75), 'mode', 'quality'),
          when(field('targetKb', 'Target size (KB)', 'number', { min: 5, default: 200 }), 'mode', 'size'),
          select('format', 'Output format', [
            ['auto', 'Auto (JPG, or WebP if transparent)'],
            ['jpeg', 'JPG'],
            ['webp', 'WebP (smallest)'],
            ['png', 'PNG (lossless)'],
          ]),
          select('maxDimension', 'Maximum width/height', [['0', 'Keep original size'], ['3840', '3840 px (4K)'], ['2560', '2560 px'], ['1920', '1920 px (Full HD)'], ['1280', '1280 px'], ['800', '800 px']]),
        ],
      },
      guide: {
        howItWorks: [
          'The image is decoded in your browser and, if you set a maximum width/height, scaled down smoothly.',
          'It is re-encoded as JPG or WebP at the quality you chose. Lower quality means smaller files with more compression artefacts.',
          'In "Target file size" mode, the tool tries different quality levels (a binary search) and keeps the highest quality that fits under your target.',
          'You see the before/after size and percentage saved - and a warning if the original was already smaller.',
        ],
        requirements: ['A JPG, PNG or WebP image up to 25 MB.', 'For a target size: JPG or WebP output (PNG has no quality setting).'],
        tips: [
          'Quality 70-80% is the sweet spot for photos: big savings, hardly visible changes.',
          'Reducing the dimensions saves far more than lowering quality - a 4000 px photo shown at 1200 px wastes over 90% of its pixels.',
          'WebP is usually 25-35% smaller than JPG at the same visual quality.',
          'Many upload forms have limits like "max 200 KB" - use Target file size mode.',
        ],
        limitations: ['Metadata (EXIF camera info, GPS location) is removed.', 'PNG output is lossless, so it rarely gets smaller - use JPG or WebP to compress.'],
        privacy: PRIVACY,
        examples: [
          { label: 'Sample photo at 70%', input: { sampleImage: SAMPLES.photo, mode: 'quality', quality: 0.7 } },
          { label: 'Photo under 50 KB', input: { sampleImage: SAMPLES.photo, mode: 'size', targetKb: 50 } },
          { label: 'Transparent logo', input: { sampleImage: SAMPLES.logo } },
        ],
      },
      faqs: [
        BATCH_FAQ,
        { q: 'How much smaller will my image get?', a: 'Typically 40-80% for photos straight from a camera or phone. Images that were already compressed for the web shrink much less.' },
        { q: 'Why did my image get bigger?', a: 'It was already well compressed (or is a PNG graphic). Re-encoding at high quality can add bytes. Lower the quality, reduce the dimensions, or keep the original.' },
        { q: 'Is the image uploaded anywhere?', a: 'No - compression happens entirely in your browser.' },
      ],
    },

    // 2. Image Rotate
    {
      name: 'Image Rotate',
      slug: 'image-rotate',
      shortDesc: 'Rotate images by any angle and flip them',
      longDesc: 'Rotate images by 90°, 180°, 270° or any custom angle (great for straightening a tilted photo), and flip them horizontally or vertically.',
      type: 'IMAGE',
      processorConfig: {
        module: m,
        runLabel: 'Rotate',
        batch: true,
        downloadSuffix: 'rotated',
        options: [
          select('angle', 'Rotate', [['90', '90° clockwise'], ['180', '180°'], ['270', '90° counter-clockwise'], ['custom', 'Custom angle...'], ['0', 'No rotation (flip only)']]),
          when(field('customAngle', 'Angle in degrees (negative = counter-clockwise)', 'number', { min: -360, max: 360, step: 0.5, default: 15 }), 'angle', 'custom'),
          when(select('background', 'Corner background', [['transparent', 'Transparent'], ['white', 'White'], ['black', 'Black']]), 'angle', 'custom'),
          outputFormat,
          checkbox('flipHorizontal', 'Flip horizontally (mirror)', false),
          checkbox('flipVertical', 'Flip vertically', false),
        ],
      },
      guide: {
        howItWorks: [
          'A new canvas is created, sized to fit the rotated image (for custom angles it grows so no corner is cut off).',
          'The canvas is turned around its centre by your angle and optionally mirrored.',
          'The original image is drawn onto it and saved. The empty corners of custom angles are transparent or filled with the colour you choose.',
        ],
        requirements: ['Any JPG, PNG, WebP or GIF image.'],
        tips: [
          'Straightening a horizon? Small angles like 2-5° are usually enough.',
          'Mirror selfies with "Flip horizontally" to show text the right way round.',
          '90° steps are lossless in layout - no pixels are cropped or blended.',
        ],
        limitations: ['Custom angles blend pixels slightly (anti-aliasing), so very sharp edges soften a little.', 'Transparent corners need PNG or WebP; JPG output is switched to PNG automatically.'],
        privacy: PRIVACY,
        examples: [
          { label: 'Rotate 90°', input: { sampleImage: SAMPLES.photo, angle: '90' } },
          { label: 'Straighten 15°', input: { sampleImage: SAMPLES.photo, angle: 'custom', customAngle: 15, background: 'white' } },
          { label: 'Mirror a logo', input: { sampleImage: SAMPLES.logo, angle: '0', flipHorizontal: true } },
        ],
      },
      faqs: [
        BATCH_FAQ,
        { q: 'Why is my phone photo sideways in some apps?', a: 'Phones store photos one way and add an "orientation" tag. Apps that ignore the tag show it sideways. Rotating here bakes the correct orientation into the pixels.' },
        { q: 'Does rotating reduce quality?', a: 'Rotating by 90° steps keeps every pixel. JPG output is re-encoded, so use a high quality or PNG if you edit the image several times.' },
      ],
    },

    // 3. Image to Grayscale
    {
      name: 'Image to Grayscale',
      slug: 'image-to-grayscale',
      shortDesc: 'Convert images to grayscale, sepia or black & white',
      longDesc: 'Turn colour images into grayscale, warm sepia or pure black & white, with an intensity slider for partial effects.',
      type: 'IMAGE',
      processorConfig: {
        module: m,
        runLabel: 'Apply effect',
        batch: true,
        downloadSuffix: 'grayscale',
        options: [
          select('effect', 'Effect', [['grayscale', 'Grayscale'], ['sepia', 'Sepia (vintage)'], ['blackwhite', 'Black & white (threshold)']]),
          when(select('method', 'Method', [['luminance', 'Luminance - matches human vision'], ['average', 'Average of R, G, B'], ['lightness', 'Lightness (min/max)']]), 'effect', 'grayscale', 'blackwhite'),
          when({ key: 'threshold', type: 'range', label: 'Threshold', min: 0, max: 255, step: 1, default: 128 }, 'effect', 'blackwhite'),
          { key: 'intensity', type: 'range', label: 'Intensity', min: 0, max: 1, step: 0.05, unit: '%', default: 1 },
          outputFormat,
        ],
      },
      guide: {
        howItWorks: [
          'Every pixel\'s red, green and blue values are read from the image.',
          'Grayscale: they are combined into one brightness value. "Luminance" weights green most and blue least, matching how bright colours look to the eye.',
          'Sepia uses a warm brown colour matrix; black & white turns each pixel fully black or white depending on the threshold.',
          'Intensity blends the result with the original colours, so 50% gives a muted, partly-desaturated look.',
        ],
        requirements: ['Any colour image.'],
        tips: [
          'Black & white with a threshold of 140-180 cleans up scanned documents and signatures.',
          'Low intensity (20-40%) gives a subtle faded, "film" look.',
        ],
        limitations: ['The effect is applied to the whole image - there is no brush for parts of it.'],
        privacy: PRIVACY,
        examples: [
          { label: 'Grayscale photo', input: { sampleImage: SAMPLES.photo } },
          { label: 'Sepia', input: { sampleImage: SAMPLES.photo, effect: 'sepia' } },
          { label: 'Black & white scan', input: { sampleImage: SAMPLES.text, effect: 'blackwhite', threshold: 160 } },
        ],
      },
      faqs: [
        BATCH_FAQ,
        { q: 'Why does "Average" look different from "Luminance"?', a: 'Our eyes see green as much brighter than blue. A plain average makes blues look too light and greens too dark; luminance weighting (21% red, 72% green, 7% blue) looks natural.' },
      ],
    },

    // 4. Image Resizer
    {
      name: 'Image Resizer',
      slug: 'image-resizer',
      shortDesc: 'Resize images to exact pixels, a percentage or social media sizes',
      longDesc: 'Resize images to any width and height, by percentage, or to ready-made sizes for Instagram, YouTube, Facebook, X and LinkedIn - with fit, crop, stretch or pad options.',
      type: 'IMAGE',
      featured: true,
      processorConfig: {
        module: m,
        runLabel: 'Resize',
        batch: true,
        downloadSuffix: 'resized',
        options: [
          select('mode', 'Resize by', [['pixels', 'Width / height in pixels'], ['percent', 'Percentage'], ['preset', 'Preset size']]),
          when(
            select('preset', 'Preset', [
              ['instagram-square', 'Instagram post - 1080×1080'],
              ['instagram-portrait', 'Instagram portrait - 1080×1350'],
              ['story', 'Story / Reel - 1080×1920'],
              ['youtube-thumbnail', 'YouTube thumbnail - 1280×720'],
              ['facebook-cover', 'Facebook cover - 820×312'],
              ['twitter-header', 'X / Twitter header - 1500×500'],
              ['linkedin-banner', 'LinkedIn banner - 1584×396'],
              ['hd', 'Full HD - 1920×1080'],
              ['4k', '4K - 3840×2160'],
              ['app-icon', 'App icon - 512×512'],
            ]),
            'mode',
            'preset'
          ),
          when(field('percent', 'Percentage (%)', 'number', { min: 1, max: 1000, default: 50 }), 'mode', 'percent'),
          when(field('width', 'Width (px)', 'number', { min: 1, max: 16000, placeholder: 'auto' }), 'mode', 'pixels'),
          when(field('height', 'Height (px)', 'number', { min: 1, max: 16000, placeholder: 'auto' }), 'mode', 'pixels'),
          when(
            select('fit', 'When both sizes are set', [
              ['fit', 'Fit inside (keep proportions)'],
              ['cover', 'Crop to fill exactly'],
              ['pad', 'Pad to fill exactly'],
              ['stretch', 'Stretch to fill exactly'],
            ]),
            'mode',
            'pixels',
            'preset'
          ),
          field('padColor', 'Padding colour (pad mode)', 'color', { default: '#ffffff' }),
          outputFormat,
        ],
      },
      guide: {
        howItWorks: [
          'Choose the new size: exact pixels, a percentage, or a preset for a social network.',
          'Give only a width or only a height and the other side follows automatically, keeping proportions.',
          'With both sides set, pick how to handle different proportions: fit inside, crop the centre to fill exactly, add padding bars, or stretch.',
          'Large reductions are done in several halving steps for a sharp, smooth result, then saved in your chosen format.',
        ],
        requirements: ['Any JPG, PNG, WebP or GIF image up to 25 MB.'],
        tips: [
          'Presets crop to fill the exact size by default - choose "Pad" to keep the whole image with bars instead.',
          'Shrinking is always safe; enlarging cannot add detail and will look soft.',
          'Resize first, then use Image Compressor for the smallest file.',
        ],
        limitations: ['Enlarging beyond the original resolution does not add detail (no AI upscaling).'],
        privacy: PRIVACY,
        examples: [
          { label: '50% smaller', input: { sampleImage: SAMPLES.photo, mode: 'percent', percent: 50 } },
          { label: 'Instagram square (crop)', input: { sampleImage: SAMPLES.photo, mode: 'preset', preset: 'instagram-square', fit: 'cover' } },
          { label: 'Fit 800×800 with padding', input: { sampleImage: SAMPLES.photo, mode: 'pixels', width: 800, height: 800, fit: 'pad', padColor: '#111827' } },
        ],
      },
      faqs: [
        BATCH_FAQ,
        { q: 'What is the difference between fit, crop, pad and stretch?', a: 'Fit keeps the whole image within the box (one side may be smaller). Crop fills the box exactly by trimming the edges. Pad fills the box exactly by adding coloured bars. Stretch fills the box by distorting the image.' },
        { q: 'Will resizing reduce quality?', a: 'Shrinking keeps images sharp. Enlarging spreads the same pixels over a bigger area, so it looks blurrier.' },
      ],
    },

    // 5. Image to Base64
    {
      name: 'Image to Base64',
      slug: 'image-to-base64',
      shortDesc: 'Convert images to Base64 data URLs for HTML, CSS and Markdown',
      longDesc: 'Encode an image as a Base64 data URL, raw Base64, an HTML <img> tag, a CSS background or Markdown, ready to paste into code - with the size overhead shown.',
      type: 'IMAGE',
      processorConfig: {
        module: m,
        runLabel: 'Convert',
        hideText: false,
        options: [select('output', 'Output', [['data-url', 'Data URL'], ['base64', 'Base64 only'], ['html', 'HTML <img> tag'], ['css', 'CSS background'], ['markdown', 'Markdown image']])],
      },
      guide: {
        howItWorks: [
          'The image file\'s bytes are read by your browser.',
          'They are encoded as Base64 text - every 3 bytes become 4 characters.',
          'The text is wrapped in the format you choose: a data URL (data:image/png;base64,…), an HTML tag, CSS, or Markdown.',
        ],
        requirements: ['Any image file. Small images (icons, logos under ~10 KB) work best.'],
        tips: [
          'Inlining small icons saves an extra network request.',
          'Base64 is about 33% larger than the file, and inlined images cannot be cached separately - for anything over ~10-20 KB, a normal image file is faster.',
        ],
        limitations: ['The image is encoded exactly as uploaded - resize or compress it first to keep the output short.'],
        privacy: PRIVACY,
        examples: [
          { label: 'Logo as data URL', input: { sampleImage: SAMPLES.logo } },
          { label: 'Logo as CSS', input: { sampleImage: SAMPLES.logo, output: 'css' } },
        ],
      },
      faqs: [{ q: 'When should I inline images as Base64?', a: 'For tiny images such as icons in CSS, email signatures, or single-file HTML documents. For normal photos use regular image files so browsers can cache them.' }],
    },

    // 6-11. Format converters
    converterTool('jpeg', 'png', SAMPLES.photo, 'Use PNG when you need lossless editing or an image that will be edited again and again.'),
    converterTool('jpeg', 'webp', SAMPLES.photo, 'WebP files are typically 25-35% smaller than JPG at similar quality - great for faster websites.'),
    converterTool('png', 'jpeg', SAMPLES.logo, 'JPG makes photos saved as PNG much smaller; transparent areas are filled with a colour you choose.'),
    converterTool('png', 'webp', SAMPLES.logo, 'WebP keeps transparency and is usually much smaller than PNG.'),
    converterTool('webp', 'jpeg', SAMPLES.webp, 'JPG works everywhere, including older software, email clients and print services.'),
    converterTool('webp', 'png', SAMPLES.webp, 'PNG is lossless, keeps transparency and opens in every image editor.'),

    // 12. Image OCR
    {
      name: 'Image OCR',
      slug: 'image-ocr',
      shortDesc: 'Extract text from images, screenshots and scans',
      longDesc: 'Recognise and extract text from photos, scans and screenshots in 12 languages - with automatic image enhancement for better accuracy. Runs in your browser.',
      type: 'IMAGE',
      processorConfig: {
        module: m,
        runLabel: 'Extract text',
        loadingNote: 'Recognising text… the first run downloads the OCR engine (~10 MB).',
        options: [
          select('language', 'Language', [
            ['eng', 'English'],
            ['spa', 'Spanish'],
            ['fra', 'French'],
            ['deu', 'German'],
            ['ita', 'Italian'],
            ['por', 'Portuguese'],
            ['nld', 'Dutch'],
            ['hin', 'Hindi'],
            ['ara', 'Arabic'],
            ['chi_sim', 'Chinese (Simplified)'],
            ['jpn', 'Japanese'],
            ['rus', 'Russian'],
          ]),
          select('layout', 'Text layout', [['auto', 'Automatic (pages, columns)'], ['block', 'One block of text'], ['line', 'A single line'], ['sparse', 'Scattered text (signs, labels)']]),
          checkbox('enhance', 'Enhance image first (recommended)', true),
        ],
      },
      guide: {
        howItWorks: [
          'If "Enhance" is on, the image is converted to grayscale, its contrast stretched, and small images enlarged - all of which help recognition.',
          'The open-source Tesseract OCR engine (compiled to WebAssembly) finds lines and words using the layout mode you choose.',
          'Each word is recognised with a neural network trained for your language, and the text is returned with a confidence score.',
        ],
        requirements: [
          'A clear image of printed text: photo, screenshot or scan. Higher resolution (text at least ~20 px tall) gives better results.',
          'An internet connection on first use to download the OCR engine and language data (~10 MB), which your browser then caches.',
        ],
        tips: [
          'Crop to just the text you need - less clutter means better accuracy.',
          'For a single line (a serial number, a sign) choose "A single line".',
          'Straighten tilted photos first with Image Rotate.',
          'Confidence under 60% means the result needs careful checking.',
        ],
        limitations: ['Handwriting is recognised poorly.', 'Complex layouts (tables, multiple columns) may come out in an unexpected order.', 'Processing a large image can take 5-20 seconds.'],
        privacy: 'Your image is processed in your browser. Only the OCR engine itself is downloaded (from the jsDelivr CDN) - your image is never uploaded.',
        examples: [
          { label: 'Sample invoice', input: { sampleImage: SAMPLES.text } },
          { label: 'Logo text (sparse)', input: { sampleImage: SAMPLES.logo, layout: 'sparse' } },
        ],
      },
      faqs: [
        { q: 'What is OCR?', a: 'Optical Character Recognition: software that finds letters in an image and turns them into editable text you can copy, search and edit.' },
        { q: 'Why is the first run slow?', a: 'The OCR engine and the language model (around 10 MB) are downloaded the first time. After that they are cached by your browser and runs are much faster.' },
        { q: 'How accurate is it?', a: 'For clean printed text, usually over 95%. Blurry photos, unusual fonts, low resolution and handwriting reduce accuracy.' },
      ],
    },
    // QR Code Generator
    {
      name: 'QR Code Generator',
      slug: 'qr-code-generator',
      shortDesc: 'Create QR codes for links, Wi-Fi, contacts, email, SMS and more',
      longDesc:
        'Make a QR code for a website, Wi-Fi network, contact card, email, phone number, SMS or any text. Pick colours, size and error correction, then download a sharp PNG or SVG - free, with no sign-up, watermark or expiry.',
      type: 'IMAGE',
      featured: true,
      processorConfig: { widget: 'qr-generator' },
      guide: {
        howItWorks: [
          'Your details are turned into the standard text format phones understand - for example WIFI:T:WPA;S:name;P:password;; for Wi-Fi, or a vCard for contacts. Open "Encoded content" to see exactly what is stored.',
          'That text is encoded into a QR code: a grid of black and white squares (modules) with built-in error correction, so the code still scans when part of it is dirty or covered.',
          'The code is drawn live in your browser as you type. PNG downloads use whole pixels per module so they stay sharp; SVG downloads are vector graphics that scale to any size for print.',
          'The tool checks your design and warns you about low contrast, inverted colours, a missing quiet zone or a very dense code - the common reasons a QR code will not scan.',
        ],
        requirements: ['The content for your code: a link, Wi-Fi name and password, contact details or any text.', 'Nothing else - no account, and the codes never expire.'],
        tips: [
          'Use high error correction (H) for printed codes that might get scratched or folded, and for codes on clothing or packaging.',
          'Keep a dark code on a light background with good contrast. Light-on-dark codes look stylish but many phone cameras cannot read them.',
          'Keep the white border (quiet zone) at 4 modules - scanners use it to find the code.',
          'Print codes at least 2 cm (0.8 in) wide, and bigger if people will scan from a distance: about 1/10 of the scanning distance.',
          'Shorter content makes a simpler, easier-to-scan code. Use a short link for long URLs.',
          'Always test-scan the final code with a couple of different phones before printing.',
        ],
        limitations: [
          'These are static QR codes: the content is stored in the code itself, so it cannot be changed after printing (but it also never expires or depends on our site).',
          'Scan statistics are not available, because the code does not pass through any tracking server.',
          'A QR code holds at most about 2,900 characters of text; Wi-Fi and contact codes are usually far below that.',
          'Adding a logo in the middle is not supported yet.',
        ],
        privacy: 'Everything happens in your browser. Your Wi-Fi password, contact details and links are never sent to our server.',
        examples: [
          { label: 'Website link', input: { type: 'url', url: 'https://example.com' } },
          { label: 'Wi-Fi for guests', input: { type: 'wifi', ssid: 'Cafe Guest', password: 'coffee2024', encryption: 'WPA', level: 'Q' } },
          { label: 'Contact card', input: { type: 'vcard', firstName: 'Ada', lastName: 'Lovelace', org: 'Analytical Engines Ltd', tel: '+44 1234 567890', contactEmail: 'ada@example.com', website: 'example.com' } },
          { label: 'Branded colours', input: { type: 'url', url: 'https://example.com/menu', dark: '#312e81', light: '#eef2ff', level: 'H' } },
        ],
      },
      faqs: [
        { q: 'Do these QR codes expire?', a: 'No. They are static codes: the content is stored in the pattern itself, not on a server, so they work forever and do not depend on this website.' },
        { q: 'How do I make a QR code for my Wi-Fi?', a: 'Choose Wi-Fi, enter the network name and password exactly as they are (they are case-sensitive) and pick the security type - almost always WPA. Guests point their camera at the code and tap to join, without typing the password.' },
        { q: 'PNG or SVG - which should I download?', a: 'PNG for screens, documents and social media. SVG for print and design tools - it is vector, so it stays perfectly sharp at any size, from a business card to a poster.' },
        { q: 'What does error correction do?', a: 'It adds redundant data so the code still scans when part of it is damaged or hidden. Low (L) recovers about 7% damage, Medium 15%, Quartile 25% and High 30%. Higher levels make the code denser.' },
        { q: 'Why does my QR code not scan?', a: 'Usual causes: too little contrast between the colours, light code on a dark background, no white border around it, printed too small, or too much content making it very dense. The warnings under the preview point these out.' },
        { q: 'Can I use the QR codes commercially?', a: 'Yes. Codes you create are yours to use anywhere - menus, packaging, flyers, business cards - with no attribution or watermark. "QR Code" is a trademark of DENSO WAVE, which allows free use of the technology.' },
      ],
    },

    // QR Code Decoder
    {
      name: 'QR Code Decoder',
      slug: 'qr-code-decoder',
      shortDesc: 'Read a QR code from an image or screenshot',
      longDesc:
        'Upload, drag in or paste a picture of a QR code to read what it contains - a link, Wi-Fi details, a contact card, text and more - without scanning it with your phone. Runs entirely in your browser.',
      type: 'IMAGE',
      processorConfig: {
        module: m,
        runLabel: 'Read QR code',
        acceptLabel: 'PNG, JPG, WEBP, GIF - a photo or screenshot of a QR code',
      },
      guide: {
        howItWorks: [
          'The image is drawn onto an invisible canvas and turned into pixel data.',
          'The open-source jsQR decoder looks for the three square finder patterns, works out the grid and reads the modules, using the built-in error correction to fix damaged parts.',
          'Large photos and tiny screenshots are tried at several sizes, and light-on-dark (inverted) codes are tried too, so more codes are found.',
          'The decoded text is then recognised - a link, Wi-Fi network, contact card, email, SMS, phone number or location - and its fields are shown in a table.',
        ],
        requirements: ['An image containing a QR code: a screenshot, a photo or a downloaded image. You can paste a screenshot with Ctrl/⌘+V.', 'The whole code must be visible, including a little of the white border around it.'],
        tips: [
          'If nothing is found, crop the image to just the QR code and try again.',
          'Photos work best taken straight on, in good light and in focus.',
          'Useful on a computer when someone sends you a QR code as an image, or to check where a code leads before scanning it with your phone.',
        ],
        limitations: [
          'Only QR codes are read - not barcodes (EAN, UPC, Code 128) or Data Matrix codes.',
          'If an image contains several QR codes, only one is read; crop to the one you need.',
          'Very blurry, heavily distorted or stylised codes (with artistic shapes) may not decode.',
        ],
        privacy: 'Your image is decoded in your browser and never uploaded. We do not open any link found in the code.',
        examples: [
          { label: 'Website link', input: { sampleImage: SAMPLES.qrLink } },
          { label: 'Wi-Fi network', input: { sampleImage: SAMPLES.qrWifi } },
          { label: 'Contact card', input: { sampleImage: SAMPLES.qrContact } },
        ],
      },
      faqs: [
        { q: 'How do I scan a QR code from a screenshot?', a: 'Take the screenshot, then press Ctrl+V (Cmd+V on a Mac) on this page to paste it, and click "Read QR code". You can also drag the image file in or choose it from your device.' },
        { q: 'Is it safe to check a QR code here?', a: 'Yes - decoding only reads the image. Nothing is opened or visited, so you can see where a link leads and decide whether to trust it before scanning it with your phone.' },
        { q: 'How do I get a Wi-Fi password from a QR code?', a: 'Decode the Wi-Fi QR code image: the table shows the network name (SSID), the password and the security type.' },
        { q: 'Why can it not find my QR code?', a: 'The code may be cut off, too small, blurred or surrounded by a lot of other detail. Crop the image tightly around the code (leaving a small white border) and try again.' },
        { q: 'Can it read barcodes too?', a: 'No, only QR codes. Barcodes such as EAN and UPC use a different system.' },
      ],
    },
    // Image Cropper
    {
      name: 'Image Cropper',
      slug: 'image-cropper',
      shortDesc: 'Crop images visually or to exact pixels, with aspect ratios and circle crop',
      longDesc:
        'Crop a photo or screenshot by dragging a box, or type exact pixel sizes. Lock common aspect ratios (1:1, 4:3, 16:9, 4:5 and more), make round profile pictures with the circle crop, and save as PNG, JPG or WebP - all in your browser.',
      type: 'IMAGE',
      featured: true,
      processorConfig: { widget: 'image-cropper' },
      guide: {
        howItWorks: [
          'Your image is opened in the browser and shown with a crop box over it. Drag the box to move it, pull a corner or edge to resize it, or drag across the image to draw a new box.',
          'Choosing an aspect ratio locks the box to that shape - 1:1 for profile pictures, 16:9 for video thumbnails, 4:5 for Instagram portrait posts and so on. "Original" keeps the image\'s own proportions.',
          'For exact results, type the X, Y, width and height in pixels. The arrow keys nudge the box one pixel at a time (ten with Shift).',
          'Crop image cuts out the selected area at full resolution on a canvas, optionally resizing it to the output width you choose. Circle crops are saved with a transparent background.',
        ],
        requirements: ['An image: PNG, JPG, WebP or GIF, up to 25 MB. Choose a file, drag it in, or paste a screenshot with Ctrl/⌘+V.'],
        tips: [
          'Profile pictures: choose Circle - most sites show avatars round, and the circle shows exactly what will be visible.',
          'Common sizes: YouTube thumbnail 16:9 (1280×720), Instagram post 1:1 or 4:5 (1080×1350), Facebook cover about 2.7:1, LinkedIn banner 4:1.',
          'Leave a little space around faces and subjects - the rule-of-thirds guides help with composition.',
          'Save photos as JPG or WebP for small files; use PNG for screenshots, graphics and anything with transparency.',
        ],
        limitations: [
          'Animated GIFs are cropped to their first frame.',
          'Metadata such as camera details (EXIF) and GPS location is not copied to the cropped image.',
          'Rotation is not included - straighten images with Image Rotate first.',
        ],
        privacy: PRIVACY,
        examples: [
          { label: 'Square (1:1)', input: { sampleImage: SAMPLES.photo, ratio: '1:1' } },
          { label: 'Circle profile picture', input: { sampleImage: SAMPLES.photo, shape: 'circle' } },
          { label: 'YouTube thumbnail (16:9)', input: { sampleImage: SAMPLES.photo, ratio: '16:9' } },
          { label: 'Instagram portrait (4:5)', input: { sampleImage: SAMPLES.photo, ratio: '4:5' } },
        ],
      },
      faqs: [
        { q: 'How do I crop an image to a circle?', a: 'Choose Circle under Shape, position the round crop over your subject and click Crop image. The result is a PNG (or WebP) with a transparent background outside the circle, ready for profile pictures and logos.' },
        { q: 'How do I crop to an exact size like 1080×1080?', a: 'Pick the 1:1 ratio, select the area you want, then enter 1080 as the output width. Or type the exact X, Y, width and height in pixels to cut out a precise area at the original resolution.' },
        { q: 'Does cropping reduce image quality?', a: 'No - the selected pixels are kept at full resolution. Quality only changes if you save as JPG or WebP at a lower quality setting, or enlarge the result with a bigger output width.' },
        { q: 'Is my photo uploaded?', a: 'No. The image is opened and cropped by your browser on your own device. Nothing is sent to a server.' },
        { q: 'Can I crop a screenshot?', a: 'Yes. Take the screenshot, press Ctrl+V (Cmd+V on a Mac) on this page to paste it, then crop and download or copy the result.' },
      ],
    },
  ],
};
