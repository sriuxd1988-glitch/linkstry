const fs = require('fs');
const path = require('path');

const articles = JSON.parse(fs.readFileSync(path.join(__dirname, 'articles_dump.json'), 'utf8'));

// Helper to check slug matching
function matchSlug(slug, pattern) {
  if (Array.isArray(pattern)) return pattern.includes(slug);
  if (pattern instanceof RegExp) return pattern.test(slug);
  return slug === pattern;
}

function createArticlePrompt(article, index) {
  const { title, category, description, toolSlug } = article;
  const slug = toolSlug.toLowerCase();

  let subject = '';
  let artStyle = '3D Isometric Render';
  let palette = 'Vibrant Indigo, Cyan, and Deep Slate';
  let composition = 'Centered hero composition, floating elements with subtle depth of field';

  // --- Category: PDF Tools ---
  if (category === 'PDF Tools') {
    artStyle = 'Modern 3D Papercraft & Frosted Glass';
    palette = 'Vibrant Crimson, Rose Quartz, and Clean Crisp White';
    if (slug === 'merge-pdf') {
      subject = `Multiple floating translucent ruby and white PDF documents gracefully merging into a single organized, bound digital folio with glowing magnetic rings`;
    } else if (slug === 'split-pdf') {
      subject = `A thick multi-page digital PDF document being cleanly divided into separate glowing translucent pages by a luminous precision laser beam`;
    } else if (slug === 'compress-pdf') {
      subject = `A high-tech digital hydraulic clamp gently compressing a dense stack of glowing PDF pages into a sleek, ultra-compact memory cartridge without losing visual clarity`;
    } else if (slug === 'rotate-pdf') {
      subject = `Floating PDF sheets surrounded by a glowing 360-degree holographic rotation dial, pivoting smoothly between portrait and landscape orientations`;
    } else if (slug === 'protect-pdf') {
      subject = `A sleek translucent frosted-glass PDF document shielded by a glowing cryptographic padlock and biometric security ring with futuristic laser shields`;
    } else if (slug === 'unlock-pdf') {
      subject = `A digital PDF document encased in glowing laser chains gracefully unlocking as a golden holographic key turns in mid-air`;
    } else if (slug === 'remove-pdf-pages') {
      subject = `A sequence of floating PDF document sheets where specific unwanted pages dissolve cleanly into luminous digital stardust while preserving the rest`;
    } else if (slug === 'organize-pdf') {
      subject = `An organized 3D carousel of translucent PDF page thumbnails floating in a neat arc, with holographic arrows indicating seamless drag-and-drop rearrangement`;
    } else if (slug === 'extract-text-from-pdf') {
      subject = `A luminous optical scanner beam passing over a scanned PDF document, lifting printed paragraphs into editable floating 3D typography`;
    } else if (slug === 'extract-images-from-pdf') {
      subject = `A digital PDF document unfolding like origami as high-resolution photo prints gracefully levitate out into floating gallery frames`;
    } else if (slug === 'pdf-to-image' || slug === 'image-to-pdf') {
      subject = `A dynamic visual bridge where crisp photography prints and structured multi-page PDF documents smoothly transform into one another in mid-air`;
    } else {
      subject = `A futuristic digital document workspace with floating glowing PDF sheets, vector typography, and clean paperless office aesthetics`;
    }
  }

  // --- Category: Network & IP ---
  else if (category === 'Network & IP') {
    artStyle = 'Futuristic Cybernetic 3D Isometric';
    palette = 'Electric Cobalt Blue, Cyberpunk Cyan, and Midnight Navy';
    if (slug === 'dns-lookup' || slug === 'mx-lookup') {
      subject = `A glowing holographic globe surrounded by orbital DNS satellite nodes, with glowing fiber-optic beams resolving domain names and MX mail servers into numeric IP packet streams`;
    } else if (['ip-address-info', 'whats-my-ip', 'ip-to-hostname', 'hostname-to-ip', 'reverse-ip-lookup'].includes(slug)) {
      subject = `An intricate 3D holographic digital world map with glowing geolocation pinpoint markers, telemetry dials, ISP routing nodes, and radiating IP data waves hovering over dark glass`;
    } else if (slug === 'ping' || slug === 'traceroute') {
      subject = `A high-speed glowing light pulse racing along an optical fiber conduit hopping between server waypoints, with a floating precision millisecond ping latency readout`;
    } else if (slug === 'open-port-checker' || slug === 'port-scanner') {
      subject = `A sleek modular server panel featuring glowing network ports, with emerald green status LEDs for open channels and protective firewall barriers for closed ports`;
    } else if (slug === 'ip-subnet-calculator') {
      subject = `An isometric architectural network grid dividing a glowing digital data block into organized geometric subnets with CIDR prefix tags floating overhead`;
    } else if (slug === 'website-status-checker' || slug === 'http-header-checker') {
      subject = `A floating futuristic website preview monitor with a vibrant glowing emerald pulse wave confirming HTTP 200 OK high-availability uptime`;
    } else if (slug === 'user-agent-finder' || slug === 'what-is-my-browser') {
      subject = `A holographic diagnostic console deconstructing a device client footprint into floating badges for OS, browser engine, hardware specs, and screen resolution`;
    } else if (slug === 'gzip-compression-test') {
      subject = `A digital data stream passing through a glowing pneumatic compression turbine, shrinking in payload size while preserving complete data integrity`;
    } else {
      subject = `A sophisticated network telemetry station with optical fiber routing, glowing packet streams, and isometric server rack infrastructure`;
    }
  }

  // --- Category: Security ---
  else if (category === 'Security') {
    artStyle = 'High-Tech Cyber Vault & Holographic 3D';
    palette = 'Emerald Neon, Obsidian Black, and Deep Sapphire';
    if (slug.includes('password')) {
      subject = `A floating heavy cryptographic titanium vault padlock encircled by revolving biometric rings, glowing alphanumeric asterisks, and a bright green multi-layered security shield`;
    } else if (slug.includes('hash')) {
      subject = `A stream of raw digital data entering a glowing geometric crystal prism and exiting as an immutable, encrypted hexadecimal hash matrix in mid-air`;
    } else if (slug.includes('ssl')) {
      subject = `A glowing green SSL padlock emblem hovering majestically above a secure HTTPS browser viewport, surrounded by translucent cryptographic certificate seals`;
    } else if (slug.includes('smtp') || slug.includes('email-validator')) {
      subject = `A sleek holographic envelope passing through a multi-point optical laser scanner verifying DKIM, SPF, and MX authentication barriers`;
    } else if (slug.includes('encryption') || slug.includes('decryption')) {
      subject = `A high-tech digital cipher chamber where readable text dissolves through a cryptographic key vortex into encrypted ciphertext`;
    } else if (slug.includes('credit-card')) {
      subject = `A holographic smart credit card with glowing EMV chip and Luhn algorithm parity verification rings floating above an illuminated terminal`;
    } else if (slug.includes('blacklist') || slug.includes('malware') || slug.includes('phishing')) {
      subject = `A cyber threat radar scope scanning suspicious IP packets, isolating malicious nodes behind a glowing quarantine forcefield`;
    } else {
      subject = `A futuristic cyber defense terminal with cryptographic cipher dials, biometric fingerprint scanner, and impenetrable glowing firewall shield`;
    }
  }

  // --- Category: Image Tools ---
  else if (category === 'Image Tools') {
    artStyle = 'Modern Creative Studio 3D Still Life';
    palette = 'Electric Coral, Vibrant Purple, Teal, and Studio Warm White';
    if (slug.includes('compress')) {
      subject = `A crystal-clear high-resolution digital photograph suspended inside a modern geometric compression frame, dramatically shrinking file size while preserving pixel-perfect sharpness`;
    } else if (slug.includes('resize') || slug.includes('crop') || slug.includes('aspect-ratio') || slug.includes('dpi')) {
      subject = `A floating vibrant landscape photograph framed by glowing neon crop boundary handles and precision aspect ratio calipers (16:9, 1:1, 4:3)`;
    } else if (slug.includes('color-picker') || slug.includes('palette')) {
      subject = `An elegant 3D holographic color spectrum wheel with glowing chromatic gradient swatches, precision glass eyedropper tool, and floating HEX/RGB code chips`;
    } else if (slug.includes('grayscale') || slug.includes('black-and-white') || slug.includes('sepia') || slug.includes('invert') || slug.includes('brightness')) {
      subject = `A stunning visual split-composition where a vivid tropical photograph seamlessly transitions across a light barrier into rich, velvety monochromatic grayscale`;
    } else if (slug.includes('rotate') || slug.includes('flip')) {
      subject = `A floating photo canvas pivoting dynamically along an axis with curved luminous directional rotation arrows and reflection mirrors`;
    } else if (slug.includes('blur') || slug.includes('pixelate')) {
      subject = `A futuristic photo loupe hovering over a portrait photograph, demonstrating precision Gaussian blur and stylized geometric glass refraction`;
    } else if (slug.includes('svg') || slug.includes('vector')) {
      subject = `A gleaming 3D vector illustration with interactive bezier curves and anchor points smoothly converting into a crisp raster grid of light`;
    } else if (slug.includes('favicon') || slug.includes('ico')) {
      subject = `A tiny glowing 16x16 pixel icon floating above a miniature 3D browser tab mock-up on a designer drafting table`;
    } else if (slug.includes('exif')) {
      subject = `A professional camera lens floating in air with holographic metadata rings detailing ISO, shutter speed, focal length, aperture, and GPS coordinates`;
    } else if (slug.includes('meme')) {
      subject = `A modern studio frame with bold impact typography and viral pop-art stickers resting on an illuminated creative creator desk`;
    } else if (slug.includes('watermark')) {
      subject = `A subtle translucent copyright logo embossing itself delicately onto a high-fashion photograph using an illuminated laser stamp`;
    } else if (slug.includes('round-corners')) {
      subject = `A photograph undergoing geometric corner curvature adjustment with glowing radius indicators softening its borders into rounded glass`;
    } else if (slug.includes('splitter')) {
      subject = `A panoramic photograph cleanly dividing into a symmetrical grid of gallery-ready multi-panel canvas prints`;
    } else {
      subject = `A creative digital photographer workspace featuring floating glass photo frames, camera lens elements, and radiant color grading prism beams`;
    }
  }

  // --- Category: JSON & Data ---
  else if (category === 'JSON & Data') {
    artStyle = 'Modern High-Tech Developer Environment 3D';
    palette = 'Dark Graphite, Cyber Cyan, and Tangerine Orange';
    if (slug.includes('beautifier') || slug.includes('validator') || slug.includes('formatter')) {
      subject = `Floating 3D curly brackets { } and structured key-value data blocks smoothly aligning from tangled code into a pristine, color-coded indented hierarchy of glass bricks`;
    } else if (slug.includes('csv') || slug.includes('tsv') || slug.includes('excel')) {
      subject = `A dynamic 3D transformation where nested JSON code blocks smoothly morph into a pristine glowing spreadsheet grid with neat tabular rows and columns`;
    } else if (slug.includes('xml')) {
      subject = `Hierarchical XML tag nodes with glowing nested branch brackets transforming smoothly into lightweight JSON data structures`;
    } else if (slug.includes('yaml')) {
      subject = `Indented human-readable YAML configuration blocks flowing through a prism and converting into compact, bracketed JSON objects`;
    } else if (slug.includes('markdown')) {
      subject = `A dual-sided floating glass display showing raw Markdown syntax on the left instantly rendering into rich, elegant, published typography on the right`;
    } else if (slug.includes('minifier')) {
      subject = `Sprawling lines of formatted code being seamlessly compressed by laser vise plates into a hyper-efficient, single-line ultra-dense glowing silicon strip`;
    } else {
      subject = `An organized data transformation hub with glowing structured schema diagrams, syntax trees, and data pipeline conveyors`;
    }
  }

  // --- Category: Developer Tools ---
  else if (category === 'Developer Tools') {
    artStyle = 'Modern High-Tech Developer Environment 3D';
    palette = 'Dark Graphite, Lime Green, and Cyber Cyan';
    if (slug.includes('minifier')) {
      subject = `Sprawling lines of HTML, CSS, and JS code being seamlessly compressed by laser vise plates into a hyper-efficient, ultra-dense glowing silicon strip`;
    } else if (slug.includes('formatter')) {
      subject = `Unformatted code text flowing across an illuminated conveyor, automatically aligning into clean indentations with syntax highlighting brackets`;
    } else if (slug.includes('sql')) {
      subject = `An organized 3D cylinder database architecture with floating SQL query ribbons, relational foreign-key links, and glowing tabular data partitions`;
    } else if (slug.includes('regex')) {
      subject = `A high-precision optical laser targeting beam scanning through complex text blocks, instantly highlighting matching pattern tokens with radiant neon amber glow`;
    } else if (slug.includes('crontab') || slug.includes('cron')) {
      subject = `A futuristic 3D clock mechanism merged with a calendar wheel, showing recurring automated time triggers glowing at exact scheduled intervals`;
    } else if (slug.includes('curl')) {
      subject = `A command-line terminal window projecting an HTTP request packet that transforms into an elegant modern JavaScript Fetch API async code block`;
    } else if (slug.includes('diff')) {
      subject = `Two floating translucent document panels side-by-side with laser highlight ribbons cleanly marking insertions in neon green and deletions in soft coral red`;
    } else if (slug.includes('uuid')) {
      subject = `A glowing random cryptographic entropy vortex assembling a flawless 36-character hexadecimal UUID string v4 in mid-air`;
    } else if (slug.includes('jwt')) {
      subject = `A three-part holographic token split into Header (coral red), Payload (violet), and Signature (cyan) with biometric cryptographic verification rings`;
    } else if (slug.includes('deobfuscator')) {
      subject = `A tangle of scrambled obfuscated code strings entering a high-tech de-scrambling laser chamber and emerging as clean, readable, structured functions`;
    } else if (slug.includes('shadow') || slug.includes('gradient')) {
      subject = `A floating frosted-glass UI card casting multi-layered realistic ray-traced shadows and fluid vibrant CSS mesh gradient backdrops`;
    } else {
      subject = `A sleek developer dashboard with floating code syntax monitors, compiler status indicators, and clean ergonomic tech aesthetics`;
    }
  }

  // --- Category: Converters ---
  else if (category === 'Converters') {
    artStyle = 'Precision Measurement & Dual-State 3D';
    palette = 'Metallic Platinum, Cerulean Blue, and Radiant Gold';
    if (slug.includes('rgb') || slug.includes('hex') || slug.includes('wheel-color')) {
      subject = `A luminous split prism showing three colored light beams (Red, Green, Blue) entering one side and emerging as sharp hexadecimal code digits on the other`;
    } else if (slug.includes('timestamp')) {
      subject = `A high-tech digital timeline where a 10-digit Unix timestamp (1700000000) converts through a glowing dial into a human-readable calendar date and clock`;
    } else if (slug.includes('currency') || slug.includes('bitcoin')) {
      subject = `Two balanced floating golden scales with world currency symbols ($ € £ ¥ ₹) and crypto tokens smoothly exchanging values through a glowing exchange rate ribbon`;
    } else if (slug.includes('length') || slug.includes('distance') || slug.includes('area')) {
      subject = `A holographic dual-measurement ruler and laser caliper simultaneously displaying metric (meters, cm) and imperial (feet, inches) units in glowing numbers`;
    } else if (slug.includes('weight') || slug.includes('mass')) {
      subject = `A precision analytical laboratory balance scale comparing kilograms and pounds with floating calibration weights in polished chrome`;
    } else if (slug.includes('temperature')) {
      subject = `A sleek dual-scale glass thermometer showing liquid crystal fluid rising between Celsius, Fahrenheit, and Kelvin calibrations against a warm-and-cool gradient background`;
    } else if (slug.includes('volume') || slug.includes('flow-rate')) {
      subject = `A graduated glass volumetric cylinder with luminescent blue fluid, comparing liters and gallons with dynamic measurement graduations`;
    } else if (slug.includes('speed') || slug.includes('pace') || slug.includes('velocity')) {
      subject = `A sleek automotive speedometer dial displaying dual readouts in km/h and mph with dynamic glowing aerodynamic motion streaks`;
    } else if (slug.includes('storage') || slug.includes('memory') || slug.includes('data-transfer')) {
      subject = `A floating futuristic solid-state drive cartridge displaying binary data expansion from megabytes to petabytes on a high-tech numeric gauge`;
    } else if (slug.includes('pressure') || slug.includes('torque') || slug.includes('power') || slug.includes('energy') || slug.includes('frequency')) {
      subject = `A high-precision industrial pressure dial gauge with dual PSI and Bar calibrations, accompanied by glowing mechanical torque torsion vectors`;
    } else if (slug.includes('roman-numeral')) {
      subject = `A classical Roman marble stone column carved with "MMXXIV" beside a sleek futuristic LED digital display showing "2024"`;
    } else if (slug.includes('number-to-words')) {
      subject = `Bold numeric digits (1,234) gracefully unfolding like origami paper into elegant calligraphy words ("One Thousand Two Hundred Thirty Four")`;
    } else if (slug.includes('electric') || slug.includes('current') || slug.includes('charge') || slug.includes('voltage')) {
      subject = `A glowing physical voltmeter and ammeter setup measuring electric current flow between copper conductor terminals with visible particle streams`;
    } else if (slug.includes('scientific-notation')) {
      subject = `Astronomical numerical figures transforming into compact scientific notation (e.g. 6.022 × 10²³) with floating exponential power badges`;
    } else if (slug.includes('ppm') || slug.includes('parts-per-million')) {
      subject = `A microscopic optical view showing trace chemical molecules measured in parts per million against a pure crystalline solvent lattice`;
    } else if (slug.includes('fuel-economy')) {
      subject = `A vehicle dashboard gauge simultaneously displaying miles per gallon (MPG) and liters per 100km (L/100km) with an eco-driving green leaf trail`;
    } else if (slug.includes('illuminance')) {
      subject = `An optical photometer measuring incident light beams in Lux and Foot-candles across a beautifully lit studio surface`;
    } else {
      subject = `A balanced high-tech dual-platform measuring apparatus smoothly transforming numerical units across an illuminated conversion bridge`;
    }
  }

  // --- Category: Web & SEO ---
  else if (category === 'Web & SEO') {
    artStyle = 'Modern 3D Digital Marketing & Web Architecture';
    palette = 'Electric Purple, Sky Blue, and Clean Crisp White';
    if (slug.includes('seo-tags') || slug.includes('meta')) {
      subject = `A floating 3D web browser window crowned with glowing rank-one medal badges, SEO audit score dials, and radiant search visibility telemetry waves`;
    } else if (slug.includes('sitemap') || slug.includes('robots')) {
      subject = `A transparent architectural 3D website hierarchy tree branching out with glowing nodes, inspected by a friendly robotic spider-crawler bot`;
    } else if (slug.includes('domain') || slug.includes('whois')) {
      subject = `A floating 3D browser address bar with glowing top-level domain extensions (.com, .io, .ai) orbiting a holographic verification seal`;
    } else if (slug.includes('twitter-card') || slug.includes('open-graph')) {
      subject = `A rich social media link preview card floating in 3D space, with polished thumbnail imagery, bold title typography, and dynamic social platform badges`;
    } else if (slug.includes('keyword-density')) {
      subject = `A floating cloud of glowing 3D keyword typography with varying font sizes and percentage frequencies highlighting optimal SEO content density`;
    } else if (slug.includes('serp')) {
      subject = `A realistic Google search engine results page mock-up floating in 3D space, showing the top position snippet with bold headline and meta description`;
    } else if (slug.includes('broken-link') || slug.includes('redirect')) {
      subject = `A network pathway of digital hyperlinks where broken cables sparkle with error markers while redirected routes curve smoothly to their new destinations`;
    } else if (slug.includes('wordpress') || slug.includes('cms')) {
      subject = `A modular 3D CMS website block assembling itself with glowing theme layers, plugins, and custom template panels`;
    } else if (slug.includes('privacy') || slug.includes('terms')) {
      subject = `A gleaming digital legal parchment stamped with a glowing compliance wax seal, GDPR badges, and cryptographic user privacy checkmarks`;
    } else if (slug.includes('schema')) {
      subject = `Structured JSON-LD schema microdata forming a glowing holographic crown over a rich web product snippet card`;
    } else {
      subject = `A high-end web strategy control panel with floating website analytics, search ranking charts, and glowing traffic funnel visualizers`;
    }
  }

  // --- Category: Text Utilities ---
  else if (category === 'Text Utilities') {
    artStyle = 'Kinetic 3D Typography & Editorial Design';
    palette = 'Neon Violet, Electric Amber, and Matte Charcoal';
    if (slug.includes('word-count') || slug.includes('character-count') || slug.includes('word-density')) {
      subject = `An open minimalist notebook made of frosted glass with floating 3D typography letters and a hovering holographic metric badge showing real-time word, character, and sentence counts`;
    } else if (slug.includes('case-converter')) {
      subject = `Kinetic 3D alphabet letters flipping dynamically between sleek lowercase glass forms and bold uppercase metallic capitals on an illuminated platform`;
    } else if (slug.includes('duplicate-lines') || slug.includes('line-break') || slug.includes('cleaner') || slug.includes('stripper')) {
      subject = `A stream of raw messy formatted text passing through an ultraviolet laser filter grid, emerging as pristine, immaculate, beautifully spaced typography`;
    } else if (slug.includes('sort-text') || slug.includes('shuffle') || slug.includes('repeater') || slug.includes('separator') || slug.includes('comma-separator')) {
      subject = `Floating blocks of text lines rearranging themselves into perfect alphabetical ascending order along a glowing laser track`;
    } else if (slug.includes('reverse-text')) {
      subject = `A dynamic mirror surface reflecting a line of text backwards letter-by-letter with a subtle chromatic shimmer`;
    } else if (slug.includes('slug')) {
      subject = `A long blog article title being trimmed and seamlessly linked with clean glowing dashes into a neat URL slug inside a sleek address bar`;
    } else if (slug.includes('palindrome')) {
      subject = `A symmetrical mirrored pedestal reflecting words with identical spelling forwards and backwards under a central green laser symmetry beam`;
    } else if (slug.includes('find-and-replace')) {
      subject = `A glowing laser search beam highlighting targeted words in an illuminated document and replacing them in real-time with golden replacement terms`;
    } else if (slug.includes('lorem-ipsum')) {
      subject = `A classical Latin manuscript dissolving gracefully into clean modern placeholder text blocks on a designer desktop`;
    } else if (slug.includes('glitch')) {
      subject = `Stylized 3D letterforms undergoing chromatic RGB split aberration with scanlines, digital noise, and cyberpunk holographic distortion`;
    } else if (slug.includes('bubble') || slug.includes('small-text') || slug.includes('upside-down')) {
      subject = `Playful, whimsical 3D balloon-like bubble typography floating weightlessly in pastel studio space, showcasing custom font transformations`;
    } else if (slug.includes('srt') || slug.includes('vtt')) {
      subject = `A cinematic video frame with glowing subtitle text ribbons synchronized precisely along an audio waveform timeline`;
    } else if (slug.includes('speech-to-text') || slug.includes('text-to-speech')) {
      subject = `A high-end studio microphone with a glowing gold diaphragm capturing voice soundwaves that materialize instantly into illuminated cursive text in mid-air`;
    } else if (slug.includes('email-extractor') || slug.includes('url-extractor')) {
      subject = `A magnetic laser beam sweeping across unformatted document chaos, selectively extracting glowing email addresses and URLs into a clean sorted list`;
    } else if (slug.includes('citation')) {
      subject = `An elegant academic research desk with scholarly books and a floating holographic citation card formatted in perfect APA, MLA, and Chicago styles`;
    } else if (slug.includes('notepad') || slug.includes('editor') || slug.includes('paste')) {
      subject = `A sleek, distraction-free minimalist writing interface floating on a dark glass desk with ambient backlighting and glowing cursor`;
    } else {
      subject = `A conceptual minimalist desk with floating 3D letterforms, optical text highlight beams, and translucent typography cards`;
    }
  }

  // --- Category: Text & Encoding ---
  else if (category === 'Text & Encoding') {
    artStyle = 'Kinetic 3D Typography & Cryptographic Glass';
    palette = 'Electric Purple, Emerald Neon, and Deep Obsidian';
    if (slug.includes('base64')) {
      subject = `Sculpted 3D typographic alphabet characters transforming through a luminous refractive crystal block into neat alphanumeric Base64 token tiles`;
    } else if (slug.includes('binary')) {
      subject = `Solid floating typography letters deconstructing into shimmering streams of emerald 0s and 1s binary code matrix against a dark glass pedestal`;
    } else if (slug.includes('hex')) {
      subject = `Ascii letters converting through a glowing digital prism into pairs of hexadecimal digits (0x41, 0x42) with cybernetic circuitry lines`;
    } else if (slug.includes('ascii')) {
      subject = `A retro-futuristic mechanical typewriter where keypresses generate glowing green ASCII character codes floating in mid-air`;
    } else if (slug.includes('url')) {
      subject = `A sleek URL web address string passing through an optical prism where reserved characters gracefully transform into glowing percent-encoded glyphs (%20, %2F)`;
    } else if (slug.includes('html-entity')) {
      subject = `Special characters like quotes, ampersands and angle brackets morphing into glowing HTML entity tokens (&amp;, &lt;, &quot;) in mid-air`;
    } else if (slug.includes('punycode') || slug.includes('unicode')) {
      subject = `An international multilingual typography sphere converting diverse non-ASCII scripts into standardized xn-- Punycode strings`;
    } else if (slug.includes('quoted-printable')) {
      subject = `Email protocol transmission lines encoding 8-bit text characters into safe 7-bit equal-sign format (=3D, =20)`;
    } else if (slug.includes('rot13')) {
      subject = `Two concentric golden alphabet cipher rings revolving smoothly by 13 positions, encrypting plain letters into classic cipher text`;
    } else {
      subject = `A modern cryptographic encoding console with floating data prisms, character transformation lattices, and neon data paths`;
    }
  }

  // --- Category: Miscellaneous ---
  else if (category === 'Miscellaneous') {
    artStyle = 'Playful High-Tech 3D Interactive';
    palette = 'Electric Purple, Solar Yellow, and Midnight Blue';
    if (slug.includes('dice')) {
      subject = `Two precision translucent acrylic dice with glowing neon pips rolling across a dark glass surface with dynamic motion blur trails`;
    } else if (slug.includes('coin')) {
      subject = `A beautifully minted golden coin caught mid-air at the apex of its spinning flip, casting glowing holographic heads and tails crests`;
    } else if (slug.includes('aim')) {
      subject = `A futuristic holographic esports shooting range with concentric neon crosshair targets and laser tracking trajectory beams`;
    } else if (slug.includes('timer') || slug.includes('stopwatch')) {
      subject = `A precision aerodynamic digital stopwatch sculpted from titanium and curved glass, showing razor-sharp elapsed time readout in a glowing neon arc`;
    } else if (slug.includes('random-number')) {
      subject = `A high-tech digital lottery tumbler with glowing numeric spheres cycling rapidly until a golden winning number floats forward`;
    } else if (slug.includes('sound-meter') || slug.includes('decibel')) {
      subject = `A sleek acoustic sound level meter with a curved dynamic decibel LED arc glowing from green to amber and red in response to sound waves`;
    } else if (slug.includes('screen-color') || slug.includes('pixel')) {
      subject = `An ultra-high-definition monitor display undergoing pure color uniformity testing across pure Red, Green, Blue, and White screens`;
    } else if (slug.includes('speed-test')) {
      subject = `A futuristic speedometer tachometer needle pinning towards gigabit speeds with glowing fiber optic rings radiating outward`;
    } else if (slug.includes('reaction-time')) {
      subject = `A high-speed neurological reflex test button switching suddenly from warning crimson to electric green with a millisecond timer dial`;
    } else {
      subject = `A dynamic interactive digital playground with glowing floating utility tokens, precision dials, and sleek minimalist gadgets`;
    }
  }

  // --- Category: Calculators ---
  else if (category === 'Calculators') {

    // 1. Download time
    if (slug === 'download-time-calculator' || slug.includes('bandwidth')) {
      artStyle = 'Futuristic High-Speed Fiber Optic 3D';
      palette = 'Electric Cyan, Cobalt Blue, and Neon Violet';
      subject = `A high-speed glowing fiber-optic data torrent funneling into a sleek holographic storage drive with an illuminated progress bar detailing transfer rate, gigabytes transferred, and exact remaining countdown minutes`;
    }

    // 2. Dates, Age, Chronology & Time
    else if (slug === 'age-calculator' || slug === 'between-dates-calculator' || slug === 'date-picker-calendar' || slug === 'working-days-calculator' || slug === 'week-number-calculator' || slug === 'leap-year-checker' || slug === 'hours-calculator' || slug === 'countdown-calculator' || slug === 'time-calculator' || slug === 'speed-distance-time-calculator') {
      artStyle = 'Conceptual Modern Chronology 3D';
      palette = 'Warm Ochre, Steel Blue, and Frosted Glass White';
      if (slug === 'age-calculator') {
        subject = `An exquisite floating hourglass made of frosted glass and gold accents filled with glowing stardust particles, beside an interactive digital calendar revealing chronological milestones and lifetime statistics`;
      } else if (slug === 'between-dates-calculator' || slug === 'working-days-calculator') {
        subject = `Two illuminated calendar date markers connected by a radiant 3D time bridge, with floating numeric tokens counting the exact days, weeks, and business days between them`;
      } else if (slug === 'speed-distance-time-calculator') {
        subject = `A holographic triangular formula pyramid (Distance = Speed × Time) floating above a miniature futuristic highway trajectory with velocity telemetry`;
      } else {
        subject = `A precision chronological dial with concentric calendar rings, countdown numerals, and astronomical orbit markers`;
      }
    }

    // 3. Academic & GPA
    else if (slug === 'gpa-calculator' || slug === 'cgpa-calculator' || slug === 'attendance-calculator' || slug === 'final-grade-calculator' || slug === 'marks-percentage-calculator') {
      artStyle = 'Modern Scholastic & Academic 3D';
      palette = 'Oxford Blue, Academic Gold, and Clean White';
      subject = `A sleek graduation mortarboard resting beside a floating illuminated report card showing a perfect 4.0 GPA, accompanied by neat stacked leather-bound textbooks and a gold-nibbed pen`;
    }

    // 4. Lifestyle, Love, Social & Wedding
    else if (slug === 'love-calculator' || slug === 'wedding-budget-calculator' || slug === 'split-bill-calculator' || slug === 'tip-calculator' || slug === 'shoe-size-converter') {
      artStyle = 'Polished Lifestyle & Social 3D';
      palette = 'Rose Gold, Champagne, and Soft Marble';
      if (slug === 'love-calculator') {
        subject = `Two glowing neon heart halves intertwining on an optical compatibility scanner platform, surrounded by floating percentage affinity rings and gentle rose-petal lighting`;
      } else if (slug === 'wedding-budget-calculator') {
        subject = `Two elegant intertwining rose gold wedding bands resting upon a luxury floral wedding budget checklist dashboard with expense categorization rings`;
      } else if (slug === 'shoe-size-converter') {
        subject = `A sleek designer sneaker on an illuminated optical measuring plate with dual holographic size charts comparing US, UK, and EU shoe sizes`;
      } else {
        subject = `A chic marble dining tabletop featuring a crisp dining receipt, floating tip percentage badges, and an equal coin distribution display`;
      }
    }

    // 5. Electric Vehicle, Energy & Carbon
    else if (slug.startsWith('ev-') || ['electricity-bill-calculator', 'carbon-footprint-calculator', 'watts-to-amps-calculator', 'kva-to-kw-calculator', 'inverter-battery-backup-calculator', 'ohms-law-calculator', 'solar-rooftop-calculator'].includes(slug)) {
      artStyle = 'Green Energy & High-Tech Electrical 3D';
      palette = 'Electric Lime Green, Cyan, and Industrial Charcoal';
      if (slug.startsWith('ev-')) {
        subject = `A sleek futuristic electric car parked at an ultra-modern glowing green charging pedestal, with floating digital meters comparing kWh charging cost against fossil fuel pumps`;
      } else if (slug === 'carbon-footprint-calculator') {
        subject = `A green glowing foliage footprint sprouting vibrant miniature trees on a digital telemetry plate measuring metric tons of CO2 offset`;
      } else if (slug === 'solar-rooftop-calculator') {
        subject = `A modern architectural villa model with high-efficiency photovoltaic solar roof tiles glowing under golden sunlight, accompanied by energy yield telemetry gauges`;
      } else if (['electricity-bill-calculator', 'inverter-battery-backup-calculator'].includes(slug)) {
        subject = `A smart domestic electricity meter glowing with kilowatt-hour telemetry, alongside a high-capacity lithium home battery backup system displaying stored power percentage`;
      } else {
        subject = `A glowing electrical schematic circuit board with Ohm's law formulas (V=IR), copper inductors, and voltage/amperage telemetry readouts`;
      }
    }

    // 6. Logistics, Freight & Agriculture
    else if (['cbm-calculator', 'truck-load-calculator', 'volumetric-weight-calculator', 'crop-yield-calculator', 'seed-rate-calculator', 'fertilizer-calculator', 'drip-irrigation-calculator', 'shipping-cost-calculator'].includes(slug)) {
      artStyle = 'Industrial Logistics & Smart Agriculture 3D';
      palette = 'Agricultural Emerald, Amber, and Container Slate';
      if (['cbm-calculator', 'truck-load-calculator', 'volumetric-weight-calculator', 'shipping-cost-calculator'].includes(slug)) {
        subject = `A 3D transparent cargo shipping container being packed with laser-measured cubic boxes with glowing volumetric dimension tags (length x width x height)`;
      } else {
        subject = `An isometric precision agriculture farm plot with lush geometric crop rows, precision drone sensor beams, and digital soil fertility meters`;
      }
    }

    // 7. Automotive & Vehicle Costs
    else if (['fuel-cost-calculator', 'mileage-calculator', 'car-depreciation-calculator', 'road-trip-cost-calculator', 'tyre-size-calculator', 'horsepower-calculator'].includes(slug)) {
      artStyle = 'Precision Automotive Engineering 3D';
      palette = 'Metallic Titanium, Racing Crimson, and Carbon Fiber Black';
      if (slug === 'tyre-size-calculator') {
        subject = `Two precision alloy car wheels and tires side-by-side with holographic measurement calipers comparing diameter, aspect ratio, and rim width against glowing blueprint grids`;
      } else if (slug === 'horsepower-calculator') {
        subject = `A high-performance mechanical engine crankshaft and gears rendered in brushed titanium with glowing torque vectors and rotational horsepower dynamics`;
      } else {
        subject = `A miniature highway route winding across a 3D topographic relief map with a modern vehicle dashboard tracking distance, fuel economy, and road trip cost`;
      }
    }

    // 8. Construction, Home & Engineering
    else if (['concrete-calculator', 'brick-calculator', 'tile-calculator', 'paint-calculator', 'square-footage-calculator', 'stair-calculator', 'ac-tonnage-calculator', 'voltage-drop-calculator', 'resistor-color-code-calculator'].includes(slug)) {
      artStyle = 'Architectural 3D Cutaway & Industrial Design';
      palette = 'Blueprint Cyan, Construction Amber, and Slate Gray';
      if (slug === 'resistor-color-code-calculator') {
        subject = `A macro isometric view of an electronic breadboard with precision ceramic resistors displaying vibrant colored bands (gold, blue, red, brown) alongside digital multimeter probes and glowing circuit schematics`;
      } else if (slug === 'ac-tonnage-calculator') {
        subject = `An architectural 3D cutaway of a modern sunlit living space with cool translucent blue aerodynamic airflow streamlines circulating from a sleek wall-mounted climate system`;
      } else if (slug === 'voltage-drop-calculator') {
        subject = `A cross-section of high-conductivity copper power cabling with glowing electrical current flow, demonstrating voltage drop distance curves on an engineering readout`;
      } else if (slug === 'stair-calculator') {
        subject = `An elegant modern floating wooden staircase model with holographic dimension callouts indicating exact riser height, tread depth, and comfortable incline angle`;
      } else {
        subject = `An architect desk with neatly stacked modular masonry bricks, ceramic tile samples, blueprint plans, and a precision laser distance measuring tool`;
      }
    }

    // 9. Health, Fitness & Medical
    else if (['bmi-calculator', 'bmr-calculator', 'calorie-calculator', 'macro-calculator', 'calories-burned-calculator', 'weight-loss-calculator', 'body-fat-calculator', 'ideal-weight-calculator', 'lean-body-mass-calculator', 'waist-to-hip-ratio-calculator', 'one-rep-max-calculator', 'target-heart-rate-calculator', 'vo2-max-calculator', 'sleep-calculator', 'water-intake-calculator', 'protein-calculator', 'pregnancy-due-date-calculator', 'pregnancy-week-calculator', 'ovulation-calculator', 'conception-calculator', 'period-calculator', 'pregnancy-weight-gain-calculator', 'carbohydrate-calculator', 'fat-intake-calculator', 'egfr-calculator', 'body-surface-area-calculator', 'blood-alcohol-bac-calculator', 'child-height-predictor'].includes(slug)) {
      artStyle = 'Clean Scandinavian Wellness 3D';
      palette = 'Fresh Mint Green, Soft Coral, and Crisp Clean White';
      if (['bmi-calculator', 'body-fat-calculator', 'lean-body-mass-calculator', 'waist-to-hip-ratio-calculator', 'ideal-weight-calculator', 'weight-loss-calculator'].includes(slug)) {
        subject = `A sleek modern frosted-glass digital smart scale with glowing LED metrics, accompanied by a flexible tape measure ribbon curling gracefully around healthy wellness zones`;
      } else if (slug === 'sleep-calculator') {
        subject = `A serene moonlit minimalist bedroom scene with a floating circadian sleep cycle waveform showing 90-minute REM cycles and an illuminated wake-up alarm dial`;
      } else if (slug === 'blood-alcohol-bac-calculator') {
        subject = `A sleek breathalyzer device with an illuminated multi-color safety zone bar gauge, an elegant glass of wine, and a protective driver safety emblem`;
      } else if (['one-rep-max-calculator', 'vo2-max-calculator', 'target-heart-rate-calculator', 'calories-burned-calculator'].includes(slug)) {
        subject = `A heavy Olympic barbell with polished chrome bumper plates resting beside a floating heart rate monitor and athletic power output curve`;
      } else if (['calorie-calculator', 'macro-calculator', 'carbohydrate-calculator', 'fat-intake-calculator', 'protein-calculator'].includes(slug)) {
        subject = `A balanced nutritional still life featuring stylized minimalist 3D food fuel cubes (avocado green, salmon pink, grain gold) arranged beside a glowing daily calorie gauge`;
      } else if (slug === 'water-intake-calculator') {
        subject = `An exquisite floating glass water carafe with pure mineral water droplets caught in mid-air, refracting sunlight above an illuminated daily hydration progress bar`;
      } else if (['pregnancy-due-date-calculator', 'pregnancy-week-calculator', 'ovulation-calculator', 'conception-calculator', 'period-calculator', 'pregnancy-weight-gain-calculator'].includes(slug)) {
        subject = `A gentle conceptual composition featuring a glowing calendar cradle, soft pastel starlight, and a delicate developmental milestone timeline`;
      } else {
        subject = `A futuristic personal wellness dashboard with glowing pulse telemetry, activity rings, and biometric health metric displays`;
      }
    }

    // 10. Math, Geometry, Chemistry & Statistics
    else if (['fraction-calculator', 'lcm-and-gcf-calculator', 'prime-number-checker', 'exponent-calculator', 'logarithm-calculator', 'quadratic-equation-solver', 'pythagorean-theorem-calculator', 'triangle-calculator', 'circle-calculator', 'permutation-and-combination-calculator', 'ratio-calculator', 'rounding-calculator', 'scientific-notation-converter', 'percentage-calculator', 'average-calculator', 'scientific-calculator', 'basic-calculator', 'long-division-calculator', 'big-number-calculator', 'binary-calculator', 'hex-calculator', 'area-calculator', 'volume-calculator', 'surface-area-calculator', 'slope-calculator', 'distance-calculator', 'number-sequence-calculator', 'percent-error-calculator', 'standard-deviation-calculator', 'probability-calculator', 'z-score-calculator', 'confidence-interval-calculator', 'p-value-calculator', 'sample-size-calculator', 'matrix-calculator', 'half-life-calculator', 'density-calculator', 'molecular-weight-calculator', 'molarity-calculator', 'heat-index-calculator'].includes(slug)) {
      artStyle = 'Abstract Mathematical 3D Visualization';
      palette = 'Deep Royal Violet, Neon Electric Blue, and Warm Amber';
      if (['percentage-calculator', 'percent-error-calculator'].includes(slug)) {
        subject = `A glowing translucent 3D percentage symbol (%) sculpted from frosted glass, floating above an interactive segmented pie chart and proportional ratio bars`;
      } else if (['pythagorean-theorem-calculator', 'triangle-calculator'].includes(slug)) {
        subject = `A right-angled triangle floating in space with glowing volumetric squares extending from its sides (a² + b² = c²) illuminated in golden light`;
      } else if (['probability-calculator', 'z-score-calculator', 'confidence-interval-calculator', 'p-value-calculator', 'standard-deviation-calculator', 'sample-size-calculator'].includes(slug)) {
        subject = `A luminous 3D Gaussian normal distribution bell curve hovering over a reflective platform, with shaded confidence intervals and standard deviation sigma markers`;
      } else if (['density-calculator', 'molecular-weight-calculator', 'molarity-calculator', 'half-life-calculator'].includes(slug)) {
        subject = `A scientific laboratory glass flask with luminescent blue liquid, showcasing atomic molecular lattice models and exponential radioactive decay curves`;
      } else if (slug === 'matrix-calculator') {
        subject = `A floating 3D matrix grid of glowing numerical coefficients surrounded by bracket planes, multiplying with optical light beams`;
      } else if (slug === 'heat-index-calculator') {
        subject = `A scientific atmospheric chamber showing ambient temperature and humidity percentage combining inside a dual-color thermal gradient gauge`;
      } else if (slug === 'circle-calculator') {
        subject = `A glowing geometric circle in mid-air displaying dynamic radius, diameter, circumference and area measurements with the golden Pi symbol (π)`;
      } else if (slug === 'fraction-calculator') {
        subject = `Geometric crystalline shapes cleanly dividing into proportional fractional slices with floating numerator and denominator digits in golden light`;
      } else {
        subject = `A golden ratio logarithmic spiral rendered in glowing laser ribbons, surrounded by floating mathematical glyphs (∑, √, π, ∫) and clean 3D coordinate planes`;
      }
    }

    // 11. Financial, Banking, Real Estate & Investments (All remaining calculators)
    else {
      artStyle = 'Luxury Fintech 3D Isometric Illustration';
      palette = 'Emerald Green, Burnished Gold, and Deep Obsidian';
      if (['sip-calculator', 'step-up-sip-calculator', 'lumpsum-calculator', 'swp-calculator', 'cagr-calculator', 'xirr-calculator', 'mutual-fund-returns-calculator', 'expense-ratio-calculator', 'wealth-growth-calculator', 'interest-calculator', 'profit-calculator', 'compound-interest-calculator'].includes(slug)) {
        subject = `A magnificent 3D ascending financial compound interest growth mountain with glowing milestone markers, gleaming gold coins stacking progressively higher, and an exponential trajectory curve`;
      } else if (['loan-emi-calculator', 'home-loan-emi-calculator', 'car-loan-emi-calculator', 'personal-loan-emi-calculator', 'tractor-loan-emi-calculator', 'flat-vs-reducing-rate-calculator', 'loan-balance-transfer-calculator', 'loan-eligibility-calculator', 'loan-prepayment-calculator', 'home-affordability-calculator', 'down-payment-calculator', 'education-loan-calculator', 'loan-tenure-and-interest-rate-calculator'].includes(slug)) {
        subject = `A miniature modern architectural house sitting beside a balanced financial scale comparing monthly principal and interest payment breakdown charts in frosted glass`;
      } else if (['income-tax-calculator', 'sales-tax-calculator', 'gst-calculator', 'gst-invoice-calculator', 'tds-calculator', 'hra-calculator', 'capital-gains-tax-calculator'].includes(slug)) {
        subject = `An organized luxury executive desk with a glowing digital ledger, translucent tax deduction tier cards, and a minimalist brass calculator with illuminated keys`;
      } else if (['salary-calculator', 'salary-converter', 'gratuity-calculator'].includes(slug)) {
        subject = `A sleek modern financial breakdown showing gross salary cleanly partitioning into net take-home pay, benefits, and tax allocations with glowing percentage rings`;
      } else if (['stock-average-calculator', 'portfolio-return-calculator', 'dividend-yield-calculator', 'brokerage-calculator', 'pe-ratio-calculator', 'intrinsic-value-calculator', 'position-size-calculator', 'risk-reward-ratio-calculator', 'options-profit-calculator', 'futures-margin-calculator', 'average-return-calculator'].includes(slug)) {
        subject = `A glowing holographic stock candlestick trading chart with green upward momentum arrows, floating ticker symbols, and asset allocation pie rings`;
      } else if (['crypto-profit-calculator', 'crypto-sip-calculator', 'bitcoin-unit-converter', 'mining-profit-calculator'].includes(slug)) {
        subject = `A futuristic cryptocurrency blockchain ledger with glowing digital tokens, cryptographic hash validation blocks, and mining hash-rate dials`;
      } else if (['retirement-calculator', 'retirement-income-calculator', 'annuity-calculator', 'safe-withdrawal-rate-calculator', 'fire-calculator', 'coast-fire-calculator', 'financial-freedom-calculator', 'ppf-calculator', 'epf-calculator', 'nps-calculator', 'nsc-calculator', 'kvp-calculator', 'scss-calculator', 'post-office-mis-calculator', 'atal-pension-yojana-calculator', 'fd-calculator', 'rd-calculator', 'sukanya-samriddhi-yojana-calculator'].includes(slug)) {
        subject = `A symbolic beach chair under a sleek minimalist palm tree beside an illuminated retirement nest-egg countdown meter and passive income gauges`;
      } else if (['rent-vs-buy-calculator', 'rental-yield-calculator', 'property-appreciation-calculator', 'stamp-duty-calculator', 'rental-property-calculator', 'rent-affordability-calculator'].includes(slug)) {
        subject = `A contemporary architectural home model evaluated on an illuminated investment balance scale against equity market portfolios`;
      } else if (['inflation-calculator', 'present-value-calculator', 'future-value-calculator', 'finance-calculator-tvm', 'npv-and-irr-calculator', 'depreciation-calculator', 'bond-calculator'].includes(slug)) {
        subject = `A balanced scale comparing a purchasing power shopping basket from the past against the future with floating inflation curve ribbons`;
      } else if (['budget-calculator', 'emergency-fund-calculator', 'monthly-savings-calculator', 'savings-goal-calculator', 'net-worth-calculator', 'child-education-calculator', 'asset-allocation-calculator'].includes(slug)) {
        subject = `A glowing hexagonal shield protecting a golden treasury vault, surrounded by categorized budget allowance rings`;
      } else if (['debt-payoff-calculator', 'apr-calculator', 'credit-card-payoff-calculator', 'debt-consolidation-calculator', 'debt-to-income-ratio-calculator', 'payback-period-calculator'].includes(slug)) {
        subject = `A heavy iron chain link fracturing and shattering into glowing stardust as a debt payoff progress thermometer reaches 100% free`;
      } else if (['discount-calculator', 'markup-calculator', 'break-even-calculator', 'roi-calculator', 'selling-price-calculator', 'commission-calculator', 'marketplace-fee-calculator', 'paypal-stripe-fee-calculator', 'cpm-calculator'].includes(slug)) {
        subject = `A retail luxury merchandise display with glowing percentage discount tags, cost-of-goods breakdown bars, and profit margin meters`;
      } else if (['term-insurance-calculator', 'ulip-calculator'].includes(slug)) {
        subject = `A luminous protective crystal umbrella shielding a family silhouette and wealth savings portfolio from rainy risk weather`;
      } else {
        subject = `A high-end financial analytical station featuring glowing 3D bar graphs, gold currency tokens, and precision return-on-investment gauges`;
      }
    }
  }

  // Fallback
  else {
    subject = `A conceptual minimalist desk with floating 3D icons, clean lighting, and modern digital utility aesthetics`;
  }

  // Full Prompt Assembly
  const fullPrompt = `${artStyle} of "${title}". ${subject}. Professional editorial banner for a tech tools website. ${composition}. Palette of ${palette}. Ultra-clean minimalist aesthetic, soft studio lighting, subtle glassmorphism refractions, ray-traced shadows, Octane render, Unreal Engine 5 aesthetic, 8k resolution, cinematic atmosphere, 16:9 aspect ratio, strictly no blurry artifacts, no deformed elements, no messy typography.`;

  const negativePrompt = `blurry, low resolution, distorted geometry, amateur render, watermark, signature, misspelled text, ugly artifacts, bad lighting, noisy background, oversaturated colors, clutter`;

  const midjourneyCmd = `/imagine prompt: ${fullPrompt} --ar 16:9 --style raw --v 6.0`;

  return {
    index: index + 1,
    title,
    category,
    description,
    toolSlug,
    artStyle,
    palette,
    subject,
    fullPrompt,
    negativePrompt,
    midjourneyCmd
  };
}

console.log('Generating accurate prompt details for all 449 articles...');
const promptList = articles.map((a, i) => createArticlePrompt(a, i));

// Verify specific troublesome tools
const checkSlugs = [
  'age-calculator',
  'stock-average-calculator',
  'payback-period-calculator',
  'period-calculator',
  'resistor-color-code-calculator',
  'ac-tonnage-calculator',
  'download-time-calculator',
  'dns-lookup',
  'shipping-cost-calculator',
  'ping',
  'gzip-compression-test',
  'portfolio-return-calculator'
];

console.log('\n--- VERIFICATION OF PREVIOUSLY COLLIDED SLUGS ---');
checkSlugs.forEach(s => {
  const item = promptList.find(p => p.toolSlug === s);
  if (item) {
    console.log(`[#${item.index}] ${item.title} (${item.category}):`);
    console.log(`   Subject: ${item.subject.slice(0, 90)}...`);
  } else {
    console.log(`Not found: ${s}`);
  }
});

fs.writeFileSync(path.join(__dirname, 'final_prompts.json'), JSON.stringify(promptList, null, 2));
console.log('\nSaved final_prompts.json with', promptList.length, 'prompts.');
