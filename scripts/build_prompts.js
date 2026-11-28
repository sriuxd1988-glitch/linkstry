const fs = require('fs');
const path = require('path');

const articles = JSON.parse(fs.readFileSync(path.join(__dirname, 'articles_dump.json'), 'utf8'));

function generatePromptData(article, index) {
  const { title, category, description, toolSlug } = article;
  const t = title.toLowerCase();
  const d = description.toLowerCase();
  const slug = toolSlug.toLowerCase();

  let subject = '';
  let artStyle = '3D Isometric Tech Illustration';
  let palette = 'Vibrant Indigo, Electric Cyan, and Deep Slate';
  let composition = 'Centered hero composition, floating elements with subtle depth of field';

  // Specific Tools & Matchers

  // === 1. PDF TOOLS ===
  if (category === 'PDF Tools' || t.includes('pdf')) {
    artStyle = 'Modern 3D Papercraft & Frosted Glass';
    palette = 'Vibrant Crimson, Rose Quartz, and Clean Crisp White';
    if (t.includes('merge') || t.includes('combine')) {
      subject = `Multiple floating translucent ruby and white PDF documents gracefully merging into a single organized, bound digital folio with glowing magnetic rings`;
    } else if (t.includes('split') || t.includes('separate')) {
      subject = `A thick multi-page digital PDF document being cleanly divided into separate glowing translucent pages by a luminous precision laser beam`;
    } else if (t.includes('compress') || t.includes('reduce')) {
      subject = `A high-tech digital hydraulic clamp gently compressing a dense stack of glowing PDF pages into a sleek, ultra-compact memory cartridge without losing visual clarity`;
    } else if (t.includes('rotate')) {
      subject = `Floating PDF sheets surrounded by a glowing 360-degree holographic rotation dial, pivoting smoothly between portrait and landscape orientations`;
    } else if (t.includes('protect') || t.includes('lock') || t.includes('password') || t.includes('encrypt')) {
      subject = `A sleek translucent frosted-glass PDF document shielded by a glowing cryptographic padlock and biometric security ring with futuristic laser shields`;
    } else if (t.includes('unlock') || t.includes('decrypt')) {
      subject = `A digital PDF document encased in glowing laser chains gracefully unlocking as a golden holographic key turns in mid-air`;
    } else if (t.includes('remove') || t.includes('delete')) {
      subject = `A sequence of floating PDF document sheets where specific unwanted pages dissolve cleanly into luminous digital stardust while preserving the rest`;
    } else if (t.includes('organize') || t.includes('reorder')) {
      subject = `An organized 3D carousel of translucent PDF page thumbnails floating in a neat arc, with holographic arrows indicating seamless drag-and-drop rearrangement`;
    } else if (t.includes('extract text') || t.includes('ocr')) {
      subject = `A luminous optical scanner beam passing over a scanned PDF document, lifting printed paragraphs into editable floating 3D typography`;
    } else if (t.includes('extract image')) {
      subject = `A digital PDF document unfolding like origami as high-resolution photo prints gracefully levitate out into floating gallery frames`;
    } else {
      subject = `A futuristic digital document workspace with floating glowing PDF sheets, vector typography, and clean paperless office aesthetics`;
    }
  }

  // === 2. NETWORK & IP ===
  else if (category === 'Network & IP' || slug.includes('ip-') || t.includes('dns') || t.includes('ping') || t.includes('port') || t.includes('traceroute')) {
    artStyle = 'Futuristic Cybernetic 3D Isometric';
    palette = 'Electric Cobalt Blue, Cyberpunk Cyan, and Midnight Navy';
    if (t.includes('dns') || t.includes('lookup') || t.includes('mx lookup')) {
      subject = `A glowing holographic globe surrounded by orbital DNS satellite nodes, with glowing fiber-optic beams resolving domain names and MX mail servers into numeric IP packet streams`;
    } else if (t.includes('whats my ip') || t.includes('ip address') || t.includes('geolocation') || t.includes('ip to hostname') || t.includes('hostname to ip')) {
      subject = `An intricate 3D holographic digital world map with glowing geolocation pinpoint markers, telemetry dials, ISP routing nodes, and radiating IP data waves hovering over dark glass`;
    } else if (t.includes('ping') || t.includes('traceroute') || t.includes('latency')) {
      subject = `A high-speed glowing light pulse racing along an optical fiber conduit hopping between server waypoints, with a floating precision millisecond ping latency readout`;
    } else if (t.includes('open port') || t.includes('port checker')) {
      subject = `A sleek modular server panel featuring glowing network ports, with emerald green status LEDs for open channels and protective firewall barriers for closed ports`;
    } else if (t.includes('subnet') || t.includes('cidr')) {
      subject = `An isometric architectural network grid dividing a glowing digital data block into organized geometric subnets with CIDR prefix tags floating overhead`;
    } else if (t.includes('website status') || t.includes('uptime') || t.includes('http header')) {
      subject = `A floating futuristic website preview monitor with a vibrant glowing emerald pulse wave confirming HTTP 200 OK high-availability uptime`;
    } else if (t.includes('user agent') || t.includes('browser')) {
      subject = `A holographic diagnostic console deconstructing a device client footprint into floating badges for OS, browser engine, hardware specs, and screen resolution`;
    } else {
      subject = `A sophisticated network telemetry station with optical fiber routing, glowing packet streams, and isometric server rack infrastructure`;
    }
  }

  // === 3. SECURITY ===
  else if (category === 'Security' || t.includes('password') || t.includes('hash') || t.includes('ssl') || t.includes('encrypt') || t.includes('smtp')) {
    artStyle = 'High-Tech Cyber Vault & Holographic 3D';
    palette = 'Emerald Neon, Obsidian Black, and Deep Sapphire';
    if (t.includes('password strength') || t.includes('password generator')) {
      subject = `A floating heavy cryptographic titanium vault padlock encircled by revolving biometric rings, glowing alphanumeric asterisks, and a bright green multi-layered security shield`;
    } else if (t.includes('hash') || t.includes('sha') || t.includes('md5') || t.includes('bcrypt')) {
      subject = `A stream of raw digital data entering a glowing geometric crystal prism and exiting as an immutable, encrypted hexadecimal hash matrix in mid-air`;
    } else if (t.includes('ssl') || t.includes('certificate')) {
      subject = `A glowing green SSL padlock emblem hovering majestically above a secure HTTPS browser viewport, surrounded by translucent cryptographic certificate seals`;
    } else if (t.includes('smtp') || t.includes('email validator')) {
      subject = `A sleek holographic envelope passing through a multi-point optical laser scanner verifying DKIM, SPF, and MX authentication barriers`;
    } else {
      subject = `A futuristic cyber defense terminal with cryptographic cipher dials, biometric fingerprint scanner, and impenetrable glowing firewall shield`;
    }
  }

  // === 4. IMAGE TOOLS ===
  else if (category === 'Image Tools' || t.includes('image') || t.includes('photo') || t.includes('svg') || t.includes('color') || t.includes('favicon')) {
    artStyle = 'Modern Creative Studio 3D Still Life';
    palette = 'Electric Coral, Vibrant Purple, Teal, and Studio Warm White';
    if (t.includes('compress') || t.includes('mb') || t.includes('kb')) {
      subject = `A crystal-clear high-resolution digital photograph suspended inside a modern geometric compression frame, dramatically shrinking file size while preserving pixel-perfect sharpness`;
    } else if (t.includes('resize') || t.includes('crop') || t.includes('aspect')) {
      subject = `A floating vibrant landscape photograph framed by glowing neon crop boundary handles and precision aspect ratio calipers (16:9, 1:1, 4:3)`;
    } else if (t.includes('color') || t.includes('palette') || t.includes('picker')) {
      subject = `An elegant 3D holographic color spectrum wheel with glowing chromatic gradient swatches, precision glass eyedropper tool, and floating HEX/RGB code chips`;
    } else if (t.includes('grayscale') || t.includes('black and white')) {
      subject = `A stunning visual split-composition where a vivid tropical photograph seamlessly transitions across a light barrier into rich, velvety monochromatic grayscale`;
    } else if (t.includes('rotate') || t.includes('flip')) {
      subject = `A floating photo canvas pivoting dynamically along an axis with curved luminous directional rotation arrows and reflection mirrors`;
    } else if (t.includes('blur') || t.includes('pixelate')) {
      subject = `A futuristic photo loupe hovering over a portrait photograph, demonstrating precision Gaussian blur and stylized geometric glass refraction`;
    } else if (t.includes('svg') || t.includes('vector') || t.includes('png')) {
      subject = `A gleaming 3D vector illustration with interactive bezier curves and anchor points smoothly converting into a crisp raster grid of light`;
    } else if (t.includes('favicon')) {
      subject = `A tiny glowing 16x16 pixel icon floating above a miniature 3D browser tab mock-up on a designer drafting table`;
    } else if (t.includes('exif')) {
      subject = `A professional camera lens floating in air with holographic metadata rings detailing ISO, shutter speed, focal length, aperture, and GPS coordinates`;
    } else if (t.includes('meme')) {
      subject = `A modern studio frame with bold impact typography and viral pop-art stickers resting on an illuminated creative creator desk`;
    } else {
      subject = `A creative digital photographer workspace featuring floating glass photo frames, camera lens elements, and radiant color grading prism beams`;
    }
  }

  // === 5. JSON, DATA & DEVELOPER TOOLS ===
  else if (category === 'JSON & Data' || category === 'Developer Tools' || t.includes('json') || t.includes('minify') || t.includes('format') || t.includes('sql') || t.includes('regex') || t.includes('cron') || t.includes('markdown') || t.includes('deobfuscator') || t.includes('jwt')) {
    artStyle = 'Modern High-Tech Developer Environment 3D';
    palette = 'Dark Graphite, Cyber Cyan, and Tangerine Orange';
    if (t.includes('json') && (t.includes('beautifier') || t.includes('format') || t.includes('validator'))) {
      subject = `Floating 3D curly brackets { } and structured key-value data blocks smoothly aligning from tangled code into a pristine, color-coded indented hierarchy of glass bricks`;
    } else if (t.includes('json to csv') || t.includes('csv to json')) {
      subject = `A dynamic 3D transformation where nested JSON code blocks smoothly morph into a pristine glowing spreadsheet grid with neat tabular rows and columns`;
    } else if (t.includes('minify') || t.includes('compressor')) {
      subject = `Sprawling lines of formatted code being seamlessly compressed by laser vise plates into a hyper-efficient, single-line ultra-dense glowing silicon strip`;
    } else if (t.includes('markdown') || t.includes('html')) {
      subject = `A dual-sided floating glass display showing raw Markdown syntax on the left instantly rendering into rich, elegant, published typography on the right`;
    } else if (t.includes('sql') || t.includes('database')) {
      subject = `An organized 3D cylinder database architecture with floating SQL query ribbons, relational foreign-key links, and glowing tabular data partitions`;
    } else if (t.includes('regex') || t.includes('regular expression')) {
      subject = `A high-precision optical laser targeting beam scanning through complex text blocks, instantly highlighting matching pattern tokens with radiant neon amber glow`;
    } else if (t.includes('cron') || t.includes('crontab')) {
      subject = `A futuristic 3D clock mechanism merged with a calendar wheel, showing recurring automated time triggers glowing at exact scheduled intervals`;
    } else if (t.includes('jwt')) {
      subject = `A three-part holographic token split into Header (coral red), Payload (violet), and Signature (cyan) with biometric cryptographic verification rings`;
    } else if (t.includes('deobfuscator') || t.includes('obfuscator')) {
      subject = `A tangle of scrambled obfuscated code strings entering a high-tech de-scrambling laser chamber and emerging as clean, readable, structured functions`;
    } else {
      subject = `A sleek developer dashboard with floating code syntax monitors, compiler status indicators, and clean ergonomic tech aesthetics`;
    }
  }

  // === 6. WEB & SEO ===
  else if (category === 'Web & SEO' || t.includes('seo') || t.includes('meta') || t.includes('sitemap') || t.includes('robots') || t.includes('domain') || t.includes('wordpress')) {
    artStyle = 'Modern 3D Digital Marketing & Web Architecture';
    palette = 'Electric Purple, Sky Blue, and Clean Crisp White';
    if (t.includes('seo') || t.includes('tag')) {
      subject = `A floating 3D web browser window crowned with glowing rank-one medal badges, SEO audit score dials, and radiant search visibility telemetry waves`;
    } else if (t.includes('sitemap') || t.includes('robots')) {
      subject = `A transparent architectural 3D website hierarchy tree branching out with glowing nodes, inspected by a friendly robotic spider-crawler bot`;
    } else if (t.includes('domain') || t.includes('whois')) {
      subject = `A floating 3D browser address bar with glowing top-level domain extensions (.com, .io, .ai) orbiting a holographic verification seal`;
    } else if (t.includes('twitter') || t.includes('open graph') || t.includes('card')) {
      subject = `A rich social media link preview card floating in 3D space, with polished thumbnail imagery, bold title typography, and dynamic social platform badges`;
    } else if (t.includes('wordpress')) {
      subject = `A modular 3D CMS website block assembling itself with glowing theme layers, plugins, and custom template panels`;
    } else if (t.includes('privacy') || t.includes('terms')) {
      subject = `A gleaming digital legal parchment stamped with a glowing compliance wax seal, GDPR badges, and cryptographic user privacy checkmarks`;
    } else {
      subject = `A high-end web strategy control panel with floating website analytics, search ranking charts, and glowing traffic funnel visualizers`;
    }
  }

  // === 7. TEXT & ENCODING / TEXT UTILITIES ===
  else if (category === 'Text & Encoding' || category === 'Text Utilities') {
    artStyle = 'Kinetic 3D Typography & Glassmorphism';
    palette = 'Neon Violet, Electric Amber, and Matte Charcoal';
    if (t.includes('base64')) {
      subject = `Sculpted 3D typographic alphabet characters transforming through a luminous refractive crystal block into neat alphanumeric Base64 token tiles`;
    } else if (t.includes('binary')) {
      subject = `Solid floating typography letters deconstructing into shimmering streams of emerald 0s and 1s binary code matrix against a dark glass pedestal`;
    } else if (t.includes('url') && (t.includes('encode') || t.includes('decode'))) {
      subject = `A sleek URL web address string passing through an optical prism where reserved characters gracefully transform into glowing percent-encoded glyphs (%20, %2F)`;
    } else if (t.includes('html entity')) {
      subject = `Special characters like quotes, ampersands and angle brackets morphing into glowing HTML entity tokens (&amp;, &lt;, &quot;) in mid-air`;
    } else if (t.includes('rot13') || t.includes('caesar')) {
      subject = `Two concentric golden alphabet cipher rings revolving smoothly by 13 positions, encrypting plain letters into classic cipher text`;
    } else if (t.includes('unicode') || t.includes('punycode') || t.includes('ascii')) {
      subject = `A multidimensional typographic matrix showing international Unicode script glyphs converting seamlessly into standardized ASCII code blocks`;
    } else if (t.includes('word count') || t.includes('character count') || t.includes('word density')) {
      subject = `An open minimalist notebook made of frosted glass with floating 3D typography letters and a hovering holographic metric badge showing real-time word, character, and sentence counts`;
    } else if (t.includes('case') || t.includes('uppercase') || t.includes('lowercase')) {
      subject = `Kinetic 3D alphabet letters flipping dynamically between sleek lowercase glass forms and bold uppercase metallic capitals on an illuminated platform`;
    } else if (t.includes('diff') || t.includes('compare')) {
      subject = `Two floating translucent document panels side-by-side with laser highlight ribbons cleanly marking insertions in neon green and deletions in soft coral red`;
    } else if (t.includes('cleaner') || t.includes('stripper') || t.includes('remove') || t.includes('line break')) {
      subject = `A stream of raw messy formatted text passing through an ultraviolet laser filter grid, emerging as pristine, immaculate, beautifully spaced typography`;
    } else if (t.includes('slug')) {
      subject = `A long blog article title being trimmed and seamlessly linked with clean glowing dashes into a neat URL slug inside a sleek address bar`;
    } else if (t.includes('palindrome')) {
      subject = `A symmetrical mirrored pedestal reflecting words with identical spelling forwards and backwards under a central green laser symmetry beam`;
    } else if (t.includes('glitch')) {
      subject = `Stylized 3D letterforms undergoing chromatic RGB split aberration with scanlines, digital noise, and cyberpunk holographic distortion`;
    } else if (t.includes('bubble') || t.includes('small text') || t.includes('upside down')) {
      subject = `Playful, whimsical 3D balloon-like bubble typography floating weightlessly in pastel studio space, showcasing custom font transformations`;
    } else if (t.includes('lorem ipsum')) {
      subject = `A classical Latin manuscript dissolving gracefully into clean modern placeholder text blocks on a designer desktop`;
    } else if (t.includes('srt') || t.includes('vtt') || t.includes('subtitle')) {
      subject = `A cinematic video frame with glowing subtitle text ribbons synchronized precisely along an audio waveform timeline`;
    } else if (t.includes('speech to text')) {
      subject = `A high-end studio microphone with a glowing gold diaphragm capturing voice soundwaves that materialize instantly into illuminated cursive text in mid-air`;
    } else if (t.includes('email extractor') || t.includes('url extractor')) {
      subject = `A magnetic laser beam sweeping across unformatted document chaos, selectively extracting glowing email addresses and URLs into a clean sorted list`;
    } else {
      subject = `A conceptual minimalist desk with floating 3D letterforms, optical text highlight beams, and translucent typography cards`;
    }
  }

  // === 8. CONVERTERS ===
  else if (category === 'Converters') {
    artStyle = 'Precision Measurement & Dual-State 3D';
    palette = 'Metallic Platinum, Cerulean Blue, and Radiant Gold';
    if (t.includes('rgb') || t.includes('hex') || t.includes('wheel color')) {
      subject = `A luminous split prism showing three colored light beams (Red, Green, Blue) entering one side and emerging as sharp hexadecimal code digits on the other`;
    } else if (t.includes('timestamp')) {
      subject = `A high-tech digital timeline where a 10-digit Unix timestamp (1700000000) converts through a glowing dial into a human-readable calendar date and clock`;
    } else if (t.includes('currency') || t.includes('bitcoin')) {
      subject = `Two balanced floating golden scales with world currency symbols ($ € £ ¥ ₹) and crypto tokens smoothly exchanging values through a glowing exchange rate ribbon`;
    } else if (t.includes('length') || t.includes('distance') || t.includes('area')) {
      subject = `A holographic dual-measurement ruler and laser caliper simultaneously displaying metric (meters, cm) and imperial (feet, inches) units in glowing numbers`;
    } else if (t.includes('weight') || t.includes('mass')) {
      subject = `A precision analytical laboratory balance scale comparing kilograms and pounds with floating calibration weights in polished chrome`;
    } else if (t.includes('volume') || t.includes('flow rate')) {
      subject = `A graduated glass volumetric cylinder with luminescent blue fluid, comparing liters and gallons with dynamic measurement graduations`;
    } else if (t.includes('temperature')) {
      subject = `A sleek dual-scale glass thermometer showing liquid crystal fluid rising between Celsius, Fahrenheit, and Kelvin calibrations against a warm-and-cool gradient background`;
    } else if (t.includes('storage') || t.includes('memory') || t.includes('data transfer')) {
      subject = `A floating futuristic solid-state drive cartridge displaying binary data expansion from megabytes to petabytes on a high-tech numeric gauge`;
    } else if (t.includes('speed') || t.includes('pace') || t.includes('velocity')) {
      subject = `A sleek automotive speedometer dial displaying dual readouts in km/h and mph with dynamic glowing aerodynamic motion streaks`;
    } else if (t.includes('pressure') || t.includes('torque') || t.includes('power') || t.includes('energy')) {
      subject = `A high-precision industrial pressure dial gauge with dual PSI and Bar calibrations, accompanied by glowing mechanical torque torsion vectors`;
    } else if (t.includes('roman numeral')) {
      subject = `A classical Roman marble stone column carved with "MMXXIV" beside a sleek futuristic LED digital display showing "2024"`;
    } else if (t.includes('number to words')) {
      subject = `Bold numeric digits (1,234) gracefully unfolding like origami paper into elegant calligraphy words ("One Thousand Two Hundred Thirty Four")`;
    } else if (t.includes('shoe size')) {
      subject = `A sleek designer sneaker on an illuminated optical measuring plate with dual holographic size charts comparing US, UK, and EU shoe sizes`;
    } else {
      subject = `A balanced high-tech dual-platform measuring apparatus smoothly transforming numerical units across an illuminated conversion bridge`;
    }
  }

  // === 9. CALCULATORS ===
  else if (category === 'Calculators' || t.includes('calculator')) {

    // 9.1 Download time & tech specs
    if (t.includes('download time') || t.includes('bandwidth')) {
      artStyle = 'Futuristic High-Speed Fiber Optic 3D';
      palette = 'Electric Cyan, Cobalt Blue, and Neon Violet';
      subject = `A high-speed glowing fiber-optic data torrent funneling into a sleek holographic storage drive with an illuminated progress bar detailing transfer rate, gigabytes transferred, and exact remaining countdown minutes`;
    }

    // 9.2 Dates, Age & Time
    else if (t.includes('age') || t.includes('between dates') || t.includes('date picker') || t.includes('working days') || t.includes('week number') || t.includes('leap year') || t.includes('hours calculator') || t.includes('countdown calculator')) {
      artStyle = 'Conceptual Modern Chronology 3D';
      palette = 'Warm Ochre, Steel Blue, and Frosted Glass White';
      if (t.includes('age')) {
        subject = `An exquisite floating hourglass made of frosted glass and gold accents filled with glowing stardust particles, beside an interactive digital calendar revealing chronological milestones and lifetime statistics`;
      } else if (t.includes('between dates') || t.includes('date picker') || t.includes('working days')) {
        subject = `Two illuminated calendar date markers connected by a radiant 3D time bridge, with floating numeric tokens counting the exact days, weeks, and business days between them`;
      } else {
        subject = `A precision chronological dial with concentric calendar rings, countdown numerals, and astronomical orbit markers`;
      }
    }

    // 9.3 Academic & GPA
    else if (t.includes('gpa') || t.includes('cgpa') || t.includes('grade') || t.includes('attendance')) {
      artStyle = 'Modern Scholastic & Academic 3D';
      palette = 'Oxford Blue, Academic Gold, and Clean White';
      subject = `A sleek graduation mortarboard resting beside a floating illuminated report card showing a perfect 4.0 GPA, accompanied by neat stacked leather-bound textbooks and a gold-nibbed pen`;
    }

    // 9.4 Lifestyle, Travel & Love
    else if (t.includes('love') || t.includes('wedding') || t.includes('split bill') || t.includes('tip')) {
      artStyle = 'Polished Lifestyle & Social 3D';
      palette = 'Rose Gold, Champagne, and Soft Marble';
      if (t.includes('love')) {
        subject = `Two glowing neon heart halves intertwining on an optical compatibility scanner platform, surrounded by floating percentage affinity rings and gentle rose-petal lighting`;
      } else if (t.includes('wedding')) {
        subject = `Two elegant intertwining rose gold wedding bands resting upon a luxury floral wedding budget checklist dashboard with expense categorization rings`;
      } else {
        subject = `A chic marble dining tabletop featuring a crisp dining receipt, floating tip percentage badges, and an equal coin distribution display`;
      }
    }

    // 9.5 Electric Vehicle, Energy & Carbon
    else if (t.includes('ev charging') || t.includes('ev vs petrol') || t.includes('electricity bill') || t.includes('carbon footprint') || t.includes('watts to amps') || t.includes('kva to kw') || t.includes('inverter battery') || t.includes("ohm's law")) {
      artStyle = 'Green Energy & High-Tech Electrical 3D';
      palette = 'Electric Lime Green, Cyan, and Industrial Charcoal';
      if (t.includes('ev') || t.includes('charging')) {
        subject = `A sleek futuristic electric car parked at an ultra-modern glowing green charging pedestal, with floating digital meters comparing kWh charging cost against fossil fuel pumps`;
      } else if (t.includes('carbon footprint')) {
        subject = `A green glowing foliage footprint sprouting vibrant miniature trees on a digital telemetry plate measuring metric tons of CO2 offset`;
      } else if (t.includes('electricity bill') || t.includes('inverter') || t.includes('battery')) {
        subject = `A smart domestic electricity meter glowing with kilowatt-hour telemetry, alongside a high-capacity lithium home battery backup system displaying stored power percentage`;
      } else {
        subject = `A glowing electrical schematic circuit board with Ohm's law formulas (V=IR), copper inductors, and voltage/amperage telemetry readouts`;
      }
    }

    // 9.6 Logistics, Agriculture & Volume
    else if (t.includes('cbm') || t.includes('truck load') || t.includes('crop yield') || t.includes('seed rate') || t.includes('fertilizer')) {
      artStyle = 'Industrial Logistics & Smart Agriculture 3D';
      palette = 'Agricultural Emerald, Amber, and Container Slate';
      if (t.includes('cbm') || t.includes('truck load')) {
        subject = `A 3D transparent cargo shipping container being packed with laser-measured cubic boxes with glowing volumetric dimension tags (length x width x height)`;
      } else {
        subject = `An isometric precision agriculture farm plot with lush geometric crop rows, precision drone sensor beams, and digital soil fertility meters`;
      }
    }

    // 9.7 Health & Medical
    else if (t.match(/bmi|bmr|body fat|calorie|water|health|protein|macro|weight|tdee|heart|pregnancy|ovulation|due date|lean body|carbohydrate|pace|vo2|sleep|blood alcohol|egfr|height|one rep max|conception|period/i)) {
      artStyle = 'Clean Scandinavian Wellness 3D';
      palette = 'Fresh Mint Green, Soft Coral, and Crisp Clean White';
      if (t.includes('bmi') || t.includes('weight') || t.includes('body fat') || t.includes('lean body')) {
        subject = `A sleek modern frosted-glass digital smart scale with glowing LED metrics, accompanied by a flexible tape measure ribbon curling gracefully around healthy wellness zones`;
      } else if (t.includes('sleep')) {
        subject = `A serene moonlit minimalist bedroom scene with a floating circadian sleep cycle waveform showing 90-minute REM cycles and an illuminated wake-up alarm dial`;
      } else if (t.includes('blood alcohol')) {
        subject = `A sleek breathalyzer device with an illuminated multi-color safety zone bar gauge, an elegant glass of wine, and a protective driver safety emblem`;
      } else if (t.includes('one rep max') || t.includes('vo2 max')) {
        subject = `A heavy Olympic barbell with polished chrome bumper plates resting beside a floating heart rate monitor and athletic power output curve`;
      } else if (t.includes('calorie') || t.includes('macro') || t.includes('carbohydrate') || t.includes('fat intake')) {
        subject = `A balanced nutritional still life featuring stylized minimalist 3D food fuel cubes (avocado green, salmon pink, grain gold) arranged beside a glowing daily calorie gauge`;
      } else if (t.includes('water')) {
        subject = `An exquisite floating glass water carafe with pure mineral water droplets caught in mid-air, refracting sunlight above an illuminated daily hydration progress bar`;
      } else if (t.includes('pregnancy') || t.includes('due date') || t.includes('conception') || t.includes('period')) {
        subject = `A gentle conceptual composition featuring a glowing calendar cradle, soft pastel starlight, and a delicate developmental milestone timeline`;
      } else {
        subject = `A futuristic personal wellness dashboard with glowing pulse telemetry, activity rings, and biometric health metric displays`;
      }
    }

    // 9.8 Engineering, Construction & Automotive
    else if (t.match(/concrete|cement|brick|tile|stair|roof|paint|drywall|gravel|mulch|asphalt|wood|resistor|voltage drop|tonnage|cable|wire|horsepower|torque|motor|engine|tyre|tire|ac tonnage/i)) {
      artStyle = 'Architectural 3D Cutaway & Industrial Design';
      palette = 'Blueprint Cyan, Construction Amber, and Slate Gray';
      if (t.includes('resistor')) {
        subject = `A macro isometric view of an electronic breadboard with precision ceramic resistors displaying vibrant colored bands (gold, blue, red, brown) alongside digital multimeter probes and glowing circuit schematics`;
      } else if (t.includes('ac tonnage') || t.includes('cooling')) {
        subject = `An architectural 3D cutaway of a modern sunlit living space with cool translucent blue aerodynamic airflow streamlines circulating from a sleek wall-mounted climate system`;
      } else if (t.includes('voltage drop') || t.includes('cable') || t.includes('wire')) {
        subject = `A cross-section of high-conductivity copper power cabling with glowing electrical current flow, demonstrating voltage drop distance curves on an engineering readout`;
      } else if (t.includes('tyre') || t.includes('tire') || t.includes('wheel')) {
        subject = `Two precision alloy car wheels and tires side-by-side with holographic measurement calipers comparing diameter, aspect ratio, and rim width against glowing blueprint grids`;
      } else if (t.includes('stair')) {
        subject = `An elegant modern floating wooden staircase model with holographic dimension callouts indicating exact riser height, tread depth, and comfortable incline angle`;
      } else if (t.includes('concrete') || t.includes('brick') || t.includes('tile') || t.includes('paint') || t.includes('asphalt')) {
        subject = `An architect desk with neatly stacked modular masonry bricks, ceramic tile samples, blueprint plans, and a precision laser distance measuring tool`;
      } else if (t.includes('horsepower') || t.includes('torque')) {
        subject = `A high-performance mechanical engine crankshaft and gears rendered in brushed titanium with glowing torque vectors and rotational horsepower dynamics`;
      } else {
        subject = `A precision engineering workbench with architectural blueprints, digital calipers, material swatches, and structural calculation readouts`;
      }
    }

    // 9.9 Math, Geometry & Science
    else if (t.match(/percent|fraction|matrix|log|exponent|algebra|quadratic|ratio|trig|geometry|statistics|standard deviation|scientific|modulo|circle|triangle|volume|area|physics|heat index|pythagorean|probability|z-score|confidence interval|p-value|sample size|prime number|lcm|permutation|rounding|slope|density|molarity|half-life/i)) {
      artStyle = 'Abstract Mathematical 3D Visualization';
      palette = 'Deep Royal Violet, Neon Electric Blue, and Warm Amber';
      if (t.includes('percentage') || t.includes('percent')) {
        subject = `A glowing translucent 3D percentage symbol (%) sculpted from frosted glass, floating above an interactive segmented pie chart and proportional ratio bars`;
      } else if (t.includes('pythagorean')) {
        subject = `A right-angled triangle floating in space with glowing volumetric squares extending from its sides (a² + b² = c²) illuminated in golden light`;
      } else if (t.includes('probability') || t.includes('z-score') || t.includes('confidence') || t.includes('p-value') || t.includes('standard deviation')) {
        subject = `A luminous 3D Gaussian normal distribution bell curve hovering over a reflective platform, with shaded confidence intervals and standard deviation sigma markers`;
      } else if (t.includes('density') || t.includes('molarity') || t.includes('half-life')) {
        subject = `A scientific laboratory glass flask with luminescent blue liquid, showcasing atomic molecular lattice models and exponential radioactive decay curves`;
      } else if (t.includes('matrix')) {
        subject = `A floating 3D matrix grid of glowing numerical coefficients surrounded by bracket planes, multiplying with optical light beams`;
      } else if (t.includes('heat index')) {
        subject = `A scientific atmospheric chamber showing ambient temperature and humidity percentage combining inside a dual-color thermal gradient gauge`;
      } else if (t.includes('fraction')) {
        subject = `Geometric crystalline shapes cleanly dividing into proportional fractional slices with floating numerator and denominator digits in golden light`;
      } else {
        subject = `A golden ratio logarithmic spiral rendered in glowing laser ribbons, surrounded by floating mathematical glyphs (∑, √, π, ∫) and clean 3D coordinate planes`;
      }
    }

    // 9.10 Financial, Real Estate & Investments
    else {
      artStyle = 'Luxury Fintech 3D Isometric Illustration';
      palette = 'Emerald Green, Burnished Gold, and Deep Obsidian';
      if (t.includes('sip') || t.includes('mutual fund') || t.includes('compound') || t.includes('cagr') || t.includes('xirr') || t.includes('lumpsum') || t.includes('swp')) {
        subject = `A magnificent 3D ascending financial compound interest growth mountain with glowing milestone markers, gleaming gold coins stacking progressively higher, and an exponential trajectory curve`;
      } else if (t.includes('emi') || t.includes('loan') || t.includes('mortgage') || t.includes('down payment')) {
        subject = `A miniature modern architectural house sitting beside a balanced financial scale comparing monthly principal and interest payment breakdown charts in frosted glass`;
      } else if (t.includes('tax') || t.includes('gst') || t.includes('tds') || t.includes('hra') || t.includes('capital gains')) {
        subject = `An organized luxury executive desk with a glowing digital ledger, translucent tax deduction tier cards, and a minimalist brass calculator with illuminated keys`;
      } else if (t.includes('salary') || t.includes('bonus') || t.includes('payroll') || t.includes('gratuity')) {
        subject = `A sleek modern financial breakdown showing gross salary cleanly partitioning into net take-home pay, benefits, and tax allocations with glowing percentage rings`;
      } else if (t.includes('stock') || t.includes('portfolio') || t.includes('dividend') || t.includes('crypto') || t.includes('intrinsic value') || t.includes('position size')) {
        subject = `A glowing holographic stock candlestick trading chart with green upward momentum arrows, floating ticker symbols, and asset allocation pie rings`;
      } else if (t.includes('fire') || t.includes('retirement') || t.includes('pension') || t.includes('safe withdrawal')) {
        subject = `A symbolic beach chair under a sleek minimalist palm tree beside an illuminated retirement nest-egg countdown meter and passive income gauges`;
      } else if (t.includes('rent vs buy') || t.includes('rental yield') || t.includes('property appreciation') || t.includes('stamp duty')) {
        subject = `A contemporary architectural home model evaluated on an illuminated investment balance scale against equity market portfolios`;
      } else if (t.includes('inflation') || t.includes('present value') || t.includes('future value') || t.includes('purchasing power')) {
        subject = `A balanced scale comparing a purchasing power shopping basket from the past against the future with floating inflation curve ribbons`;
      } else if (t.includes('budget') || t.includes('emergency fund') || t.includes('savings')) {
        subject = `A glowing hexagonal shield protecting a golden treasury vault, surrounded by categorized budget allowance rings`;
      } else if (t.includes('debt') || t.includes('payoff')) {
        subject = `A heavy iron chain link fracturing and shattering into glowing stardust as a debt payoff progress thermometer reaches 100% free`;
      } else if (t.includes('discount') || t.includes('markup') || t.includes('margin') || t.includes('break-even') || t.includes('profit') || t.includes('selling price')) {
        subject = `A retail luxury merchandise display with glowing percentage discount tags, cost-of-goods breakdown bars, and profit margin meters`;
      } else {
        subject = `A high-end financial analytical station featuring glowing 3D bar graphs, gold currency tokens, and precision return-on-investment gauges`;
      }
    }
  }

  // === 10. MISCELLANEOUS ===
  else {
    artStyle = 'Playful High-Tech 3D Interactive';
    palette = 'Electric Purple, Solar Yellow, and Midnight Blue';
    if (t.includes('dice')) {
      subject = `Two precision translucent acrylic dice with glowing neon pips rolling across a dark glass surface with dynamic motion blur trails`;
    } else if (t.includes('coin')) {
      subject = `A beautifully minted golden coin caught mid-air at the apex of its spinning flip, casting glowing holographic heads and tails crests`;
    } else if (t.includes('aim') || t.includes('trainer')) {
      subject = `A futuristic holographic esports shooting range with concentric neon crosshair targets and laser tracking trajectory beams`;
    } else if (t.includes('timer') || t.includes('stopwatch')) {
      subject = `A precision aerodynamic digital stopwatch sculpted from titanium and curved glass, showing razor-sharp elapsed time readout in a glowing neon arc`;
    } else {
      subject = `A dynamic interactive digital playground with glowing floating utility tokens, precision dials, and sleek minimalist gadgets`;
    }
  }

  // Final Prompts Assembly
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

console.log('Generating refined prompts for all 449 articles...');
const promptList = articles.map((a, idx) => generatePromptData(a, idx));

fs.writeFileSync(path.join(__dirname, 'prompts_data.json'), JSON.stringify(promptList, null, 2));
console.log('Saved refined prompts_data.json successfully with', promptList.length, 'items!');
