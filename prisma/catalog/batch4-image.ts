import { CatalogTool, checkbox, field, select, when } from './types';

/**
 * Batch 4 image tools: favicon package, video to GIF, SVG <-> PNG, meme generator, text to image,
 * "compress image to N KB" pages and reverse image search. All run in the browser.
 */

const PRIVACY = 'Your image never leaves your device - it is processed by your browser and nothing is uploaded.';
const PHOTO = '/samples/sample-photo.jpg';
const LOGO = '/samples/sample-logo.png';
const ICON = '/samples/sample-icon.png';
const SVG_LOGO = '/samples/sample-logo.svg';
const SVG_BADGE = '/samples/sample-badge.svg';
const BATCH_FAQ = { q: 'Can I process several images at once?', a: 'Yes. Select or drop up to 20 images together. The same settings are applied to each one, and you can download them one by one or all together as a ZIP file.' };

const background = [
  select('background', 'Background', [['transparent', 'Transparent'], ['color', 'Solid colour']]),
  when(field('bgColor', 'Background colour', 'color', { default: '#ffffff' }), 'background', 'color'),
];

// ---------- Compress image to an exact size ----------

const SIZE_PAGES: { kb: number; label: string; slug: string; useFor: string; tip: string }[] = [
  { kb: 20, label: '20 KB', slug: 'compress-image-to-20kb', useFor: 'exam and job application forms (signatures and passport photos are often limited to 10-20 KB)', tip: 'For 20 KB, also set a maximum width of 800 px or smaller - photos from phones are far too big for this limit at full size.' },
  { kb: 50, label: '50 KB', slug: 'compress-image-to-50kb', useFor: 'government, exam and visa forms that limit photo uploads to 50 KB', tip: 'Passport-style photos usually reach 50 KB easily at 600-800 px wide.' },
  { kb: 100, label: '100 KB', slug: 'compress-image-to-100kb', useFor: 'online applications, profile pictures and email attachments with a 100 KB limit', tip: 'At 100 KB a 1280 px photo still looks sharp on screen.' },
  { kb: 200, label: '200 KB', slug: 'compress-image-to-200kb', useFor: 'website images and upload forms with a 200 KB limit', tip: '200 KB is a good budget for a full-width website image at 1920 px.' },
  { kb: 1024, label: '1 MB', slug: 'compress-image-to-1mb', useFor: 'email, chat apps and portals that refuse files over 1 MB', tip: 'Most phone photos (3-8 MB) fit under 1 MB at full resolution with almost no visible change.' },
];

const compressPage = (p: (typeof SIZE_PAGES)[number]): CatalogTool => ({
  name: `Compress Image to ${p.label}`,
  slug: p.slug,
  shortDesc: `Reduce a JPG, PNG or WebP image to under ${p.label}`,
  longDesc: `Make any photo smaller than ${p.label} in one click - ideal for ${p.useFor}. The highest quality that fits is found automatically, right in your browser.`,
  type: 'IMAGE',
  processorConfig: {
    module: 'image',
    runLabel: `Compress to ${p.label}`,
    batch: true,
    downloadSuffix: p.kb === 1024 ? 'under-1mb' : `under-${p.kb}kb`,
    defaults: { mode: 'size' },
    options: [
      field('targetKb', 'Target size (KB)', 'number', { min: 5, default: p.kb }),
      select('maxDimension', 'Maximum width/height', [['0', 'Keep original size'], ['2560', '2560 px'], ['1920', '1920 px (Full HD)'], ['1280', '1280 px'], ['800', '800 px'], ['600', '600 px'], ['400', '400 px']], p.kb <= 50 ? '800' : '0'),
      select('format', 'Output format', [['jpeg', 'JPG (accepted everywhere)'], ['webp', 'WebP (smallest)'], ['auto', 'Auto (WebP if transparent)']]),
    ],
  },
  guide: {
    howItWorks: [
      'Your image is decoded in the browser and, if you choose a maximum width/height, scaled down smoothly first.',
      `The tool tries different JPG (or WebP) quality levels with a binary search and keeps the highest quality that stays under ${p.label}.`,
      'You see the final size, the quality used and how much smaller it is - and a clear message if the target cannot be reached at that resolution.',
    ],
    requirements: ['A JPG, PNG or WebP image up to 25 MB.', 'JPG or WebP output (PNG is lossless and cannot be squeezed to a target size).'],
    tips: [
      p.tip,
      'Reducing the dimensions saves far more than lowering quality - if the result looks blocky, choose a smaller maximum width instead.',
      `Need a different size? Type any number into "Target size" - the page is just a preset for ${p.label}.`,
    ],
    limitations: ['Transparent PNGs become JPG with a white background unless you pick WebP or Auto.', 'Camera metadata (EXIF, GPS) is removed.'],
    privacy: PRIVACY,
    examples: [
      { label: `Photo under ${p.label}`, input: { sampleImage: PHOTO, targetKb: p.kb, maxDimension: p.kb <= 50 ? '800' : '0' } },
      { label: 'Logo as WebP', input: { sampleImage: LOGO, targetKb: p.kb, format: 'webp', maxDimension: '0' } },
    ],
  },
  faqs: [
    { q: `How do I reduce an image to ${p.label}?`, a: `Choose the image and click "Compress to ${p.label}". The best quality that fits is found automatically, and the result downloads with "under-${p.kb === 1024 ? '1mb' : `${p.kb}kb`}" in its name.` },
    { q: 'What if the image cannot get that small?', a: 'Very large photos may still be over the limit at the lowest quality. Set a smaller "Maximum width/height" (800 px or 600 px) and try again - that always works.' },
    { q: 'Will my photo look worse?', a: `Only as much as needed to fit. For most photos the change at ${p.label} is hard to see on screen; tiny limits like 20 KB need a smaller picture size.` },
    BATCH_FAQ,
    { q: 'Is my image uploaded?', a: 'No. Compression runs entirely in your browser.' },
  ],
});

export const batch4ImageTools: CatalogTool[] = [
  {
    name: 'Favicon Generator',
    slug: 'favicon-generator',
    shortDesc: 'Create a complete favicon package from one image',
    longDesc:
      'Turn a logo or image into every icon a website needs: favicon.ico (16, 32, 48 px), PNG favicons, the Apple touch icon, Android icons and site.webmanifest - downloaded as one ZIP, with the HTML tags to paste into your page.',
    type: 'IMAGE',
    featured: true,
    processorConfig: {
      module: 'image',
      runLabel: 'Generate favicons',
      acceptLabel: 'PNG, JPG, SVG or WebP - square, 512 px or larger is best',
      snippetLabel: 'Paste into your <head>',
      options: [
        ...background,
        when({ key: 'radius', type: 'range', label: 'Corner rounding', min: 0, max: 50, step: 5, unit: '%', default: 0 }, 'background', 'color'),
        { key: 'padding', type: 'range', label: 'Padding', min: 0, max: 30, step: 2, unit: '%', default: 0 },
        field('appName', 'Site name (for the web manifest)', 'text', { placeholder: 'My Website' }),
        field('themeColor', 'Theme colour (browser bar on mobile)', 'color', { default: '#ffffff' }),
      ],
    },
    guide: {
      howItWorks: [
        'Your image is placed on a 512×512 canvas - centred, with the padding, background and corner rounding you choose.',
        'From that master, every size is drawn with high-quality scaling: 16, 32 and 48 px packed into favicon.ico, plus 16 and 32 px PNGs, a 180 px Apple touch icon and 192/512 px Android icons.',
        'A site.webmanifest file is written with your site name and colours, so the icons appear when your site is added to a phone home screen.',
        'Everything is zipped on your device. The HTML tags to paste into your page are shown below the preview.',
      ],
      requirements: ['A square image of at least 512×512 px gives the sharpest icons. Simple logos work better than photos at 16 px.', 'SVG logos are ideal - they scale without blurring.'],
      tips: [
        'Unzip the files into the root folder of your website (next to index.html), then paste the HTML tags into the <head> of every page.',
        'Tiny icons lose detail - test how the 16 px version looks; a simplified mark or single letter often reads better than a full logo.',
        'iPhones show transparent touch icons on black, so the Apple icon automatically gets a background.',
        'Using a framework? In Next.js put favicon.ico and apple-icon.png in the app folder; in WordPress use Appearance → Customize → Site Identity.',
      ],
      limitations: ['Animated images become still icons.', 'The safari-pinned-tab SVG (for old Safari versions) is not generated - modern Safari uses the regular favicon.'],
      privacy: PRIVACY,
      examples: [
        { label: 'Transparent logo', input: { sampleImage: LOGO } },
        { label: 'Logo on rounded colour', input: { sampleImage: LOGO, background: 'color', bgColor: '#0f172a', radius: 20, padding: 14, appName: 'Linkstry Demo', themeColor: '#0f172a' } },
      ],
    },
    faqs: [
      { q: 'Which favicon files does a website need in 2026?', a: 'favicon.ico (for older browsers and tools that request /favicon.ico), a 32 px PNG, a 180 px apple-touch-icon.png and a web manifest with 192 px and 512 px icons. This generator creates all of them.' },
      { q: 'Where do I put the favicon files?', a: 'In the root folder of your site, so they are reachable at /favicon.ico, /apple-touch-icon.png and so on. Then paste the HTML tags into the <head> of your pages.' },
      { q: 'Why does my favicon not change?', a: 'Browsers cache favicons aggressively. Hard-refresh the page (Ctrl+F5 / Cmd+Shift+R), or open it in a private window to see the new icon.' },
      { q: 'Is my logo uploaded?', a: 'No. All icons are created in your browser and zipped on your device.' },
    ],
  },
  {
    name: 'Video to GIF',
    slug: 'video-to-gif',
    shortDesc: 'Turn a video clip into an animated GIF',
    longDesc: 'Convert part of an MP4, WebM or MOV video into an animated GIF. Pick the start and length, frame rate, width and colours - all in your browser, without uploading your video.',
    type: 'IMAGE',
    featured: true,
    processorConfig: { widget: 'video-to-gif' },
    guide: {
      howItWorks: [
        'Your browser opens the video locally and shows a preview, its size and length.',
        'For the part you choose, the video is jumped to each frame time (for example 10 times per second) and the picture is drawn onto a canvas at the width you picked.',
        'Each frame gets its own palette of up to 256 colours (GIF\'s limit) and is added to the animation with the right delay, using the open-source gifenc encoder.',
        'The finished GIF is shown with its size and frame count, ready to download.',
      ],
      requirements: ['A video your browser can play: MP4 (H.264), WebM or MOV in Safari. Up to 500 MB.', 'GIFs can be up to 20 seconds and 300 frames.'],
      tips: [
        'Keep GIFs short: 2-6 seconds at 10 fps and 480 px is usually under 5 MB.',
        'Pause the preview where the moment starts and click "Start from the paused video position".',
        'Lower the colours or width if the file is too large for the app you are posting to.',
        'For anything longer than a few seconds, a short MP4 is far smaller than a GIF - most platforms accept both.',
      ],
      limitations: ['GIFs have no sound.', 'Each frame is limited to 256 colours, so gradients in videos can look slightly grainy.', 'Some formats (like MKV or HEVC on Windows) may not open if your browser cannot play them.'],
      privacy: 'Your video never leaves your device - frames are read and encoded by your browser.',
      examples: [{ label: 'Animated example clip', input: { fps: 12, width: 320, length: 3 } }],
    },
    faqs: [
      { q: 'How do I make a GIF from a video?', a: 'Choose the video, set where the GIF should start and how long it should be, then click "Convert to GIF". Download it when the preview appears.' },
      { q: 'Why is my GIF so large?', a: 'GIF stores every frame as a full picture with simple compression. Reduce the length, frames per second, width or colours - each roughly halves the size when halved.' },
      { q: 'Can I convert a YouTube video?', a: 'Only videos stored on your device. Downloading videos from YouTube is against its terms unless the video owner allows it.' },
      { q: 'Is my video uploaded?', a: 'No. Everything happens in your browser, which is why even large videos are processed without waiting for an upload.' },
    ],
  },
  {
    name: 'SVG to PNG',
    slug: 'svg-to-png',
    shortDesc: 'Convert SVG vector images to sharp PNG, JPG or WebP',
    longDesc: 'Turn SVG files into PNG (or JPG/WebP) at any size - 1× to 4× or an exact width - with a transparent or solid background. The vector is drawn at the target size, so it stays perfectly sharp.',
    type: 'IMAGE',
    processorConfig: {
      module: 'image',
      runLabel: 'Convert SVG',
      batch: true,
      compareSizes: false,
      accept: 'image/svg+xml,.svg',
      acceptLabel: 'SVG file',
      downloadSuffix: 'converted',
      options: [
        select('scale', 'Size', [['1', '1× (original size)'], ['2', '2× (retina)'], ['3', '3×'], ['4', '4×'], ['width', 'Exact width']], '2'),
        when(field('width', 'Width (px)', 'number', { min: 1, max: 8000, default: 1024 }), 'scale', 'width'),
        select('format', 'Save as', [['png', 'PNG (keeps transparency)'], ['jpeg', 'JPG'], ['webp', 'WebP']]),
        ...background,
      ],
    },
    guide: {
      howItWorks: [
        'The SVG\'s own size is read from its width, height or viewBox.',
        'A copy of the SVG is given the exact pixel size you asked for, so the browser draws the vector shapes at full resolution - no blurry upscaling.',
        'The drawing is saved as PNG, JPG or WebP, with a transparent or solid background.',
      ],
      requirements: ['An .svg file up to 25 MB.', 'Fonts used by the SVG must be installed on your device or embedded in the file.'],
      tips: [
        'Use 2× or 3× for icons and logos shown on high-resolution (retina) screens.',
        'Need a specific size for an app store or social profile? Choose "Exact width".',
        'Convert many icons at once - select up to 20 SVG files.',
      ],
      limitations: [
        'External images and web fonts referenced by URL are not loaded (browsers block them when drawing an SVG as an image).',
        'Animations (SMIL or CSS) are captured at their first frame.',
      ],
      privacy: PRIVACY,
      examples: [
        { label: 'Logo at 2×', input: { sampleImage: SVG_LOGO, scale: '2' } },
        { label: 'Badge 1200 px on white', input: { sampleImage: SVG_BADGE, scale: 'width', width: 1200, background: 'color', bgColor: '#ffffff' } },
      ],
    },
    faqs: [
      { q: 'Will the PNG be blurry?', a: 'No. The vector is rendered at the exact output size, so lines and text stay crisp even at 4× or 4000 px wide.' },
      { q: 'Why is my text in the wrong font?', a: 'SVGs that use a web font by name only look right if that font is installed on your device. Convert text to outlines (paths) in your design app before exporting for exact results.' },
      BATCH_FAQ,
      { q: 'Is the SVG uploaded?', a: 'No. The conversion runs in your browser.' },
    ],
  },
  {
    name: 'PNG to SVG',
    slug: 'png-to-svg',
    shortDesc: 'Trace PNG and JPG images into scalable SVG vectors',
    longDesc: 'Convert a PNG or JPG logo, icon or drawing into an SVG vector by tracing its shapes and colours. Choose the detail level and number of colours, then download a file that scales to any size.',
    type: 'IMAGE',
    processorConfig: {
      module: 'image',
      runLabel: 'Trace to SVG',
      acceptLabel: 'PNG, JPG or WebP - logos and drawings work best',
      downloadSuffix: 'traced',
      loadingNote: 'Tracing shapes - this can take a few seconds',
      options: [
        select('preset', 'Style', [['default', 'Balanced'], ['detailed', 'Detailed (more paths)'], ['curvy', 'Smooth curves'], ['sharp', 'Sharp corners'], ['posterized2', 'Poster (few colours)'], ['grayscale', 'Grayscale']]),
        { key: 'colors', type: 'range', label: 'Colours', min: 2, max: 64, step: 1, default: 16 },
        select('maxSize', 'Trace resolution', [['800', '800 px (recommended)'], ['400', '400 px (fast, simpler)'], ['1200', '1200 px (more detail)'], ['2000', '2000 px (slow)']]),
      ],
    },
    guide: {
      howItWorks: [
        'The image is scaled to the trace resolution and its colours are reduced to the number you choose.',
        'The open-source ImageTracer library finds the outline of each colour area and fits straight lines and curves to it.',
        'Each area becomes an SVG path filled with its colour, scaled back to the original image size.',
      ],
      requirements: ['A PNG, JPG or WebP image up to 25 MB.', 'Best results with flat colours: logos, icons, clip art, line drawings and scanned sketches.'],
      tips: [
        'Fewer colours give cleaner, smaller SVGs - try 2-8 colours for logos.',
        'Use "Smooth curves" for hand-drawn art and "Sharp corners" for geometric logos.',
        'Start from the largest, cleanest version of the image you have; blurry or JPEG-noisy edges create extra shapes.',
      ],
      limitations: [
        'Photos produce huge SVGs with thousands of shapes - vectors suit flat artwork, not photographs.',
        'Text is traced as shapes, not editable text.',
        'Fine gradients become bands of solid colour.',
      ],
      privacy: PRIVACY,
      examples: [
        { label: 'Logo, 8 colours', input: { sampleImage: LOGO, colors: 8, preset: 'default' } },
        { label: 'Icon, poster style', input: { sampleImage: ICON, preset: 'posterized2', colors: 4 } },
      ],
    },
    faqs: [
      { q: 'Can I convert a photo to SVG?', a: 'You can, but the result is a large file made of thousands of colour patches, a bit like a poster effect. SVG is best for logos, icons and drawings.' },
      { q: 'How do I get a cleaner result?', a: 'Lower the number of colours, use a larger and sharper source image, and try the "Smooth curves" or "Sharp corners" style.' },
      { q: 'Is the image uploaded?', a: 'No. Tracing runs entirely in your browser.' },
    ],
  },
  {
    name: 'Meme Generator',
    slug: 'meme-generator',
    shortDesc: 'Add top and bottom captions to any picture',
    longDesc: 'Make a meme from your own picture: classic white Impact text with a black outline, sized to fit automatically. Change the font, colours and size, then download as JPG or PNG - no watermark.',
    type: 'IMAGE',
    processorConfig: { widget: 'meme-generator' },
    guide: {
      howItWorks: [
        'Your picture is drawn onto a canvas (scaled to at most 1600 px so the meme stays easy to share).',
        'Each caption is wrapped onto lines and its size is chosen automatically so it fits the top or bottom third of the picture - or set a fixed size.',
        'The text is drawn with an outline so it reads on any background. The preview updates as you type, and the download is exactly what you see.',
      ],
      requirements: ['Any picture your browser can open (JPG, PNG, WebP, GIF - the first frame).'],
      tips: ['Keep captions short - memes read best at one or two lines each.', 'Paste a screenshot straight in with Ctrl/⌘+V.', 'Use JPG for sharing in chats and PNG if you will edit the meme again.'],
      limitations: ['Animated GIFs become a still image.', 'Only use pictures you have the right to share.'],
      privacy: PRIVACY,
      examples: [{ label: 'Sample photo', input: { sampleImage: PHOTO, top: 'When the tests pass', bottom: 'On the first try' } }],
    },
    faqs: [
      { q: 'What font do memes use?', a: 'The classic meme font is Impact in white with a black outline - the default here. If Impact is not installed (some Linux and Android devices), a similar bold font is used.' },
      { q: 'Is there a watermark?', a: 'No. Your download contains only your picture and captions.' },
      { q: 'Is my picture uploaded?', a: 'No. The meme is created in your browser.' },
    ],
  },
  {
    name: 'Text to Image',
    slug: 'text-to-image',
    shortDesc: 'Turn text into a PNG or JPG picture',
    longDesc: 'Create an image from text: quotes for social media, announcements, code-free banners or text you need to share as a picture. Pick the font, size, colours, width and alignment, then download.',
    type: 'TEXT',
    processorConfig: {
      module: 'image',
      runLabel: 'Create image',
      outputLabel: 'Image',
      placeholder: 'The best way to predict the future is to create it.',
      options: [
        select('font', 'Font', [['sans', 'Sans-serif'], ['serif', 'Serif'], ['mono', 'Monospace'], ['handwriting', 'Handwriting'], ['impact', 'Impact']]),
        field('fontSize', 'Font size (px)', 'number', { min: 8, max: 200, default: 48 }),
        checkbox('bold', 'Bold'),
        select('align', 'Alignment', [['center', 'Centre'], ['left', 'Left'], ['right', 'Right']]),
        field('color', 'Text colour', 'color', { default: '#111827' }),
        select('background', 'Background', [['color', 'Solid colour'], ['transparent', 'Transparent']]),
        when(field('bgColor', 'Background colour', 'color', { default: '#ffffff' }), 'background', 'color'),
        field('width', 'Image width (px, 0 = fit the text)', 'number', { min: 0, max: 4000, default: 1080 }),
        field('padding', 'Padding (px)', 'number', { min: 0, max: 400, default: 60 }),
        select('format', 'Save as', [['png', 'PNG'], ['jpeg', 'JPG'], ['webp', 'WebP']]),
      ],
    },
    guide: {
      howItWorks: [
        'Your text is measured in the chosen font and wrapped onto lines that fit the image width (your own line breaks are kept).',
        'The image height is calculated from the number of lines, then the text is drawn onto a canvas with your colours and alignment.',
        'The canvas is saved as PNG, JPG or WebP for download.',
      ],
      requirements: ['Up to 5,000 characters of text.', 'Fonts come from your device; the generic choices (sans-serif, serif, monospace) always work.'],
      tips: ['1080 px wide suits Instagram and most social posts.', 'Set width to 0 for a tight image around a single line, such as a label or a button.', 'Choose PNG with a transparent background to place text on top of other designs.'],
      limitations: ['Emoji appear in your system\'s emoji style.', 'Very long text makes very tall images - split it into several images for social posts.'],
      privacy: 'The image is created in your browser - your text is not sent anywhere.',
      examples: [
        { label: 'Quote card', input: { text: '"The best way to predict the future is to create it."\n- Peter Drucker', font: 'serif', fontSize: 56, color: '#ffffff', bgColor: '#1e1b4b', width: 1080, padding: 90 } },
        { label: 'Code-style label', input: { text: 'npm install alltools', font: 'mono', fontSize: 32, color: '#22c55e', bgColor: '#0f172a', width: 0, padding: 32, align: 'left' } },
      ],
    },
    faqs: [
      { q: 'How do I turn text into an image?', a: 'Type or paste your text, choose the font, colours and width, then click "Create image" and download it.' },
      { q: 'Why does the font look different on another computer?', a: 'Fonts are taken from the device that creates the image. Once downloaded, the picture looks the same everywhere.' },
      { q: 'Is my text sent anywhere?', a: 'No. The image is drawn in your browser.' },
    ],
  },
  {
    name: 'Reverse Image Search',
    slug: 'reverse-image-search',
    shortDesc: 'Search Google Lens, Bing, Yandex and TinEye with an image URL',
    longDesc: 'Find where a picture comes from, spot fake profiles and locate higher-resolution copies: paste an image address and open it in Google Lens, Bing Visual Search, Yandex and TinEye with one click each.',
    type: 'IMAGE',
    processorConfig: { widget: 'reverse-image-search' },
    guide: {
      howItWorks: [
        'You paste the web address of an image. It is checked and shown as a preview.',
        'Each search engine has a "search by image URL" address. The buttons open those pages in new tabs, and each engine downloads the image itself and finds matches.',
        'Compare the results: engines index different parts of the web, so using several finds more.',
      ],
      requirements: ['The address of an image that is publicly available on the internet (right-click an image → "Copy image address").', 'Images behind a login or on your own computer cannot be fetched by search engines.'],
      tips: [
        'TinEye is best for finding the original source and older copies; Google Lens for products and places; Yandex for faces and locations.',
        'Checking a dating or social profile? Search the profile photo - stolen pictures usually show up on other sites.',
        'For a photo on your device, open Google Lens or Bing directly and drag the file into their search box.',
      ],
      limitations: ['This page only builds the search links - results come from the search engines and follow their privacy policies.', 'Some sites block other services from downloading their images, so a search may find nothing.'],
      privacy: 'This site does not fetch or store the image. When you click a search button, the image address is sent to that search engine.',
      examples: [{ label: 'Wikipedia photo', input: { url: 'https://upload.wikimedia.org/wikipedia/commons/a/a8/Tour_Eiffel_Wikimedia_Commons.jpg' } }],
    },
    faqs: [
      { q: 'What is a reverse image search?', a: 'Instead of typing words, you search with a picture. The search engine finds the same or similar images and the pages that use them.' },
      { q: 'How do I get an image URL?', a: 'Right-click the image (or long-press on a phone) and choose "Copy image address", then paste it here.' },
      { q: 'Can I upload a photo from my phone?', a: 'Not through this page - it only works with image addresses. Open Google Lens or Bing on your phone and choose the photo there.' },
    ],
  },
  ...SIZE_PAGES.map(compressPage),
];
