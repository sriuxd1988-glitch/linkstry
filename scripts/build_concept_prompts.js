const fs = require('fs');
const path = require('path');

const articles = JSON.parse(fs.readFileSync(path.join(__dirname, 'articles_dump.json'), 'utf8'));

// Helper to sanitize
function clean(str) {
  return str.replace(/\s+/g, ' ').trim();
}

// Generate surreal conceptual editorial prompt for each tool
function createConceptPrompt(article, index) {
  const { title, category, description, toolSlug } = article;
  const slug = toolSlug.toLowerCase();

  let tagline = '';
  let heroProp = '';
  let humanInteraction = '';
  let doodleAccents = 'purple spark and lightning doodle scribbles';

  // ==========================================
  // 1. PDF TOOLS (11 items)
  // ==========================================
  if (category === 'PDF Tools') {
    if (slug === 'merge-pdf') {
      tagline = 'Stop juggling loose pages. Bring them together.';
      heroProp = 'an oversized robotic metallic crane claw suspended from the ceiling holding a giant 4-foot-tall glowing translucent PDF document page with an electric purple header above an open luxury purple portfolio binder';
      humanInteraction = 'a creative professional in an electric purple (#7C3AED) jacket stands beside the binder, guiding multiple loose flying document sheets into one cohesive volume';
      doodleAccents = 'hand-drawn purple paperclip and binding loop doodle scribbles in mid-air';
    } else if (slug === 'split-pdf') {
      tagline = 'Extract only what you need. Cut the clutter.';
      heroProp = 'a giant 5-foot-tall multi-page PDF document made of translucent frosted glass standing upright, with a glowing vertical purple laser beam slicing through its spine';
      humanInteraction = 'a modern creator in black streetwear and purple sneakers cleanly pulling away the single perfect page they need while the remainder stands neatly behind';
      doodleAccents = 'hand-drawn purple scissor and dotted-line cut doodle marks floating in the air';
    } else if (slug === 'compress-pdf') {
      tagline = 'Heavy documents? Squeeze the megabytes, preserve the quality.';
      heroProp = 'a heavy-duty industrial hydraulic vice clamp painted in matte graphite and electric purple, compressing a dense 4-foot-thick stack of glowing PDF pages into a sleek ultra-thin memory card';
      humanInteraction = 'a young tech professional in an oversized purple hoodie operating the clamp release lever with an expression of relief';
      doodleAccents = 'hand-drawn purple downward compression arrows and weight doodles floating in space';
    } else if (slug === 'rotate-pdf') {
      tagline = 'Turn chaos right side up with a single spin.';
      heroProp = 'an enormous 5-foot-tall sideways PDF document mounted inside a giant circular rotating steering wheel mechanism in electric purple';
      humanInteraction = 'a stylish person giving the giant wheel a decisive spin to rotate the document into perfect vertical alignment';
      doodleAccents = 'curved hand-drawn purple 360-degree rotation arrows and circular swooshes';
    } else if (slug === 'protect-pdf') {
      tagline = 'Total confidentiality. Locked down tight.';
      heroProp = 'a massive 6-foot frosted-glass PDF document secured with an enormous heavy titanium vault padlock in vibrant electric purple (#7C3AED) clamped through its corner';
      humanInteraction = 'a security specialist in a sleek purple turtleneck standing guard with an oversized glowing purple biometric cipher key';
      doodleAccents = 'hand-drawn purple shield, keyhole, and padlock doodle accents';
    } else if (slug === 'unlock-pdf') {
      tagline = 'Break the chains. Free your documents.';
      heroProp = 'a giant glowing PDF document wrapped in heavy metallic chains that are shattering and bursting open as a massive golden-and-purple key unlocks the center padlock';
      humanInteraction = 'a creative professional reaching out with both hands as the document is released from its digital vault';
      doodleAccents = 'hand-drawn purple starbursts and unlocking spark doodles';
    } else if (slug === 'remove-pdf-pages') {
      tagline = 'Delete the filler. Keep only the masterpiece.';
      heroProp = 'a floating carousel of oversized translucent PDF pages where several unwanted pages are dissolving into glowing purple stardust clouds';
      humanInteraction = 'a curator in an electric purple overcoat pointing an illuminated laser stylus to pluck out unnecessary filler pages';
      doodleAccents = 'hand-drawn purple X-marks and trash bin doodles floating in mid-air';
    } else if (slug === 'organize-pdf') {
      tagline = 'Every page in its rightful place.';
      heroProp = 'a wall-sized modular grid of giant magnetic PDF page tiles, sliding smoothly along illuminated tracks into perfect chronological sequence';
      humanInteraction = 'a designer in black jeans and an electric purple hoodie rearranging the oversized page tiles like a massive puzzle board';
      doodleAccents = 'hand-drawn purple drag-and-drop indicator arrows and numbering doodles';
    } else if (slug === 'extract-text-from-pdf') {
      tagline = 'Turn trapped document scans into live, editable words.';
      heroProp = 'a giant scanned paper document resting on the floor under a massive glowing purple optical scanner bar that lifts printed text into floating 3D typography';
      humanInteraction = 'a writer catching the floating glowing letters in mid-air and placing them into an open digital notebook';
      doodleAccents = 'hand-drawn purple quotation marks and typography sparks';
    } else if (slug === 'extract-images-from-pdf') {
      tagline = 'Pull out high-res visuals without losing a pixel.';
      heroProp = 'an oversized PDF document opening up like a magic jewelry box as large framed high-definition art prints float upward into the studio space';
      humanInteraction = 'a photographer in a purple jacket carefully holding one of the floating framed images with gallery gloves';
      doodleAccents = 'hand-drawn purple camera shutter and frame corner doodles';
    } else {
      tagline = 'Master your digital paperwork with effortless precision.';
      heroProp = 'a futuristic paperless office desk with giant floating translucent PDF sheets, electric purple folders, and precision binder clips';
      humanInteraction = 'a professional sitting on an oversized purple cube organizing the digital documents';
      doodleAccents = 'hand-drawn purple document outlines and sparkles';
    }
  }

  // ==========================================
  // 2. IMAGE TOOLS (36 items)
  // ==========================================
  else if (category === 'Image Tools') {
    if (slug.includes('compress')) {
      tagline = 'Squeeze the weight, keep the crispness.';
      heroProp = 'a sleek industrial hydraulic press gently compressing an oversized 5-foot-tall high-definition photograph down into a paper-thin glowing purple memory cartridge';
      humanInteraction = 'a young designer in an electric purple (#7C3AED) hoodie and black jeans stands beside the press watching the transformation with relief, heavy grey metal weights abandoned on the floor';
      doodleAccents = 'hand-drawn purple spark doodle accents and downward pressure arrows';
    } else if (slug.includes('resize') || slug.includes('crop') || slug.includes('aspect-ratio') || slug.includes('dpi')) {
      tagline = 'Frame your vision to absolute perfection.';
      heroProp = 'an enormous 6-foot landscape photograph framed by massive glowing neon purple crop corner brackets (16:9 aspect ratio)';
      humanInteraction = 'a creative director holding giant optical measuring calipers against the frame to adjust the composition to pixel perfection';
      doodleAccents = 'hand-drawn purple framing corners, rule-of-thirds grid lines, and dimensional arrows';
    } else if (slug.includes('color-picker') || slug.includes('palette')) {
      tagline = 'Extract the perfect shade from any moment.';
      heroProp = 'a giant 4-foot-tall glass eyedropper tool filled with glowing electric purple pigment hovering over a massive chromatic color swatch circle on the floor';
      humanInteraction = 'a digital artist in streetwear with purple paint accents guiding the eyedropper to capture exact HEX codes';
      doodleAccents = 'hand-drawn purple paint splatters, color droplet arcs, and chromatic swatches';
    } else if (slug.includes('grayscale') || slug.includes('black-and-white') || slug.includes('sepia') || slug.includes('invert')) {
      tagline = 'Strip away distractions. Reveal pure emotion.';
      heroProp = 'a giant freestanding translucent glass barrier: one half displays a vibrant full-color photograph that instantly turns into dramatic velvety black and white as it passes through an electric purple laser frame';
      humanInteraction = 'a fashion model walking halfway through the glass barrier, split between monochrome and electric purple styling';
      doodleAccents = 'hand-drawn purple contrast suns, half-moon icons, and light ray scribbles';
    } else if (slug.includes('rotate') || slug.includes('flip')) {
      tagline = 'Flip the script and find a fresh angle.';
      heroProp = 'an oversized canvas print suspended in mid-air, caught mid-flip with dynamic motion blur along a glowing purple axis bar';
      humanInteraction = 'a dancer in a purple jacket striking an acrobatic pose underneath, mirrored perfectly by the rotating canvas';
      doodleAccents = 'hand-drawn purple circular motion swooshes and curved arrows';
    } else if (slug.includes('blur') || slug.includes('pixelate')) {
      tagline = 'Keep what matters sharp. Conceal the rest.';
      heroProp = 'an enormous frosted-glass magnifying loupe with an electric purple rim hovering over an oversized portrait, blurring sensitive areas into artistic frosted glass while eyes remain razor-sharp';
      humanInteraction = 'a privacy specialist in dark clothes and purple sneakers adjusting the focal loupe';
      doodleAccents = 'hand-drawn purple frosted sparkle doodles and geometric pixel grid marks';
    } else if (slug.includes('svg') || slug.includes('vector')) {
      tagline = 'Infinitely scalable. Crisp at any dimension.';
      heroProp = 'a giant 3D vector illustration with glowing interactive bezier curves and anchor points being pulled and sculpted in space by illuminated purple cables';
      humanInteraction = 'a vector designer in a purple windbreaker holding an oversized glowing pen-tool stylus, pulling a curved bezier anchor handle';
      doodleAccents = 'hand-drawn purple pen-tool nibs, curved anchor handles, and node dots';
    } else if (slug.includes('favicon') || slug.includes('ico')) {
      tagline = 'Tiny footprint, undeniable brand presence.';
      heroProp = 'a miniature 16x16 glowing purple icon held delicately with oversized tweezers above a life-sized browser mockup';
      humanInteraction = 'a front-end developer looking through a jeweler magnifying visor with a purple band';
      doodleAccents = 'hand-drawn purple magnifying glass doodles and browser tab outlines';
    } else if (slug.includes('exif')) {
      tagline = 'Every photograph has hidden secrets.';
      heroProp = 'a giant 4-foot camera lens standing vertically with holographic electric purple rings radiating outward, displaying shutter speed, ISO, aperture, and GPS coordinates';
      humanInteraction = 'a photographer in black cargo pants and purple sweater inspecting the floating optical data rings';
      doodleAccents = 'hand-drawn purple aperture blades, shutter dial circles, and GPS pinpoints';
    } else if (slug.includes('watermark')) {
      tagline = 'Protect your visual legacy everywhere.';
      heroProp = 'an enormous, heavy metallic stamp with an electric purple handle stamping a subtle glowing copyright watermark logo onto a giant luxury art print';
      humanInteraction = 'an artist firmly pressing the giant stamp down with a triumphant posture';
      doodleAccents = 'hand-drawn purple seal stamps, copyright symbols, and starbursts';
    } else if (slug.includes('meme')) {
      tagline = 'Tap into culture. Spark instant virality.';
      heroProp = 'a giant museum picture frame holding a viral cultural scene, crowned with bold oversized impact letters glowing in electric purple';
      humanInteraction = 'a creator grinning while adding humorous speech bubble stickers to the giant frame';
      doodleAccents = 'hand-drawn purple speech bubbles, laugh lines, and exclamation points';
    } else {
      tagline = 'Transform pixels into pure visual brilliance.';
      heroProp = 'an oversized modern creative drafting easel with glowing photo canvases, precision color loupes, and electric purple studio accessories';
      humanInteraction = 'a creator in modern purple streetwear inspecting high-resolution photographic prints';
      doodleAccents = 'hand-drawn purple light flashes and artistic scribble accents';
    }
  }

  // ==========================================
  // 3. NETWORK & IP (17 items)
  // ==========================================
  else if (category === 'Network & IP') {
    if (slug === 'dns-lookup' || slug === 'mx-lookup') {
      tagline = 'Connect the name to the source instantly.';
      heroProp = 'a glowing 4-foot holographic globe resting on a minimalist pedestal, encircled by orbital satellite rings with electric purple fiber-optic cables resolving a giant glowing domain name into numeric IP coordinates';
      humanInteraction = 'a network engineer in a purple bomber jacket tracing a glowing fiber line directly from the domain to the server node';
      doodleAccents = 'hand-drawn purple satellite orbits, signal pulse waves, and DNS record tags (A, MX, CNAME)';
    } else if (['ip-address-info', 'whats-my-ip', 'ip-to-hostname', 'hostname-to-ip', 'reverse-ip-lookup'].includes(slug)) {
      tagline = 'Discover your digital coordinates and footprint.';
      heroProp = 'an enormous 5-foot-tall holographic world map hovering inches above the floor, pinpointed by a massive glowing electric purple GPS location beacon with radiating telemetry rings';
      humanInteraction = 'a user in modern casual clothes sitting on a giant purple sphere beside the map, checking their exact public IP coordinates';
      doodleAccents = 'hand-drawn purple geolocation pins, radar sweeps, and digital telemetry waves';
    } else if (slug === 'ping' || slug === 'traceroute') {
      tagline = 'Speed is everything. Measure latency in milliseconds.';
      heroProp = 'a high-speed glowing light pulse in electric purple racing along an optical conduit between two 6-foot server pylons, with an oversized digital millisecond stopwatch showing 12ms';
      humanInteraction = 'a track athlete in a purple track jacket in starting block position beside the laser track, ready to sprint';
      doodleAccents = 'hand-drawn purple speed blur lines, lightning bolts, and millisecond stopwatch ticks';
    } else if (slug === 'open-port-checker' || slug === 'port-scanner') {
      tagline = 'Lock down open doors before someone walks through.';
      heroProp = 'a life-size high-tech bank vault door embedded with 10 glowing circular ports: closed ports glow solid titanium grey while open ports emit intense electric purple light';
      humanInteraction = 'a cybersecurity auditor in an electric purple coat with a handheld diagnostic scanner checking each port lock';
      doodleAccents = 'hand-drawn purple keyhole shields, status checkmarks, and radar sweeps';
    } else if (slug === 'ip-subnet-calculator') {
      tagline = 'Carve networks into clean, efficient partitions.';
      heroProp = 'a giant luminous cubic IP block cleanly split into organized modular geometric subnet cubes by glowing purple laser dividing walls, with CIDR /24 prefix tags';
      humanInteraction = 'a systems architect in streetwear slotting a glowing purple subnet block into the master infrastructure';
      doodleAccents = 'hand-drawn purple architectural grid lines, division brackets, and binary labels';
    } else if (slug === 'website-status-checker' || slug === 'http-header-checker') {
      tagline = 'Never miss a beat. Confirm 100% uptime.';
      heroProp = 'a massive 6-foot monitor displaying a website homepage with an energetic, glowing electric purple heartbeat ECG pulse confirming HTTP 200 OK status';
      humanInteraction = 'a founder wearing a purple crewneck cheering with raised hands in front of the green-and-purple uptime monitor';
      doodleAccents = 'hand-drawn purple heart-rate waveforms, celebration stars, and 100% checkmarks';
    } else if (slug === 'user-agent-finder' || slug === 'what-is-my-browser') {
      tagline = 'Decode your digital signature down to the device.';
      heroProp = 'a life-size holographic magnifying mirror reflecting a person, but breaking their silhouette into floating glass cards showing OS, browser engine, screen resolution, and hardware';
      humanInteraction = 'a stylish person looking into the mirror with curiosity, wearing an electric purple jacket';
      doodleAccents = 'hand-drawn purple browser window frames, silicon chip outlines, and device badges';
    } else if (slug === 'gzip-compression-test') {
      tagline = 'Shrink network payloads for blazing web speeds.';
      heroProp = 'a giant glowing pneumatic compression wind-tunnel tube painted in matte black and electric purple, sucking in heavy bloated code packets and outputting featherlight compressed streams';
      humanInteraction = 'a web performance engineer holding an anemometer measuring the accelerated data flow';
      doodleAccents = 'hand-drawn purple wind streamlines, feather icons, and speed gauges';
    } else {
      tagline = 'Demystify the internet infrastructure with clear telemetry.';
      heroProp = 'an oversized futuristic server rack infrastructure with glowing purple optical cables and network telemetry diagnostics';
      humanInteraction = 'a network admin in purple streetwear monitoring data traffic flows';
      doodleAccents = 'hand-drawn purple signal waves and data packet pulses';
    }
  }

  // ==========================================
  // 4. SECURITY (12 items)
  // ==========================================
  else if (category === 'Security') {
    if (slug.includes('password')) {
      tagline = 'Unbreakable passwords. Impenetrable defense.';
      heroProp = 'an enormous, heavy-duty bank vault padlock in electric purple (#7C3AED) clamped through a giant keyboard Spacebar, surrounded by floating cryptographic cipher rings and asterisks';
      humanInteraction = 'a creator in a sleek purple hoodie holding a giant glowing golden master key with biometric teeth';
      doodleAccents = 'hand-drawn purple padlock doodles, asterisks (***), and armor shield outlines';
    } else if (slug.includes('hash')) {
      tagline = 'One-way cryptographic fingerprinting.';
      heroProp = 'a massive geometric crystal prism resting on the studio floor: raw text sentences enter one side and emerge as an immutable 64-character SHA-256 hash string in glowing purple neon';
      humanInteraction = 'a cryptographer in minimalist black and purple observing the light transformation';
      doodleAccents = 'hand-drawn purple crystal facets, hexadecimal digits (0x), and laser beams';
    } else if (slug.includes('ssl')) {
      tagline = 'Secure the handshake. Build visitor trust.';
      heroProp = 'a monumental glowing green and electric purple SSL padlock emblem hovering majestically over a giant browser address bar with "https://" in bold glowing white letters';
      humanInteraction = 'an ecommerce owner proudly leaning against the secure SSL padlock emblem';
      doodleAccents = 'hand-drawn purple security badges, encrypted handshakes, and trust seal ribbons';
    } else if (slug.includes('encryption') || slug.includes('decryption')) {
      tagline = 'Scramble the signal. Protect the message.';
      heroProp = 'an oversized ancient Enigma-style cryptographic cylinder wheel crafted in titanium and electric purple, spinning rapidly to scramble readable text into unbreakable code';
      humanInteraction = 'an agent in an electric purple trench coat adjusting the cipher wheel alignment';
      doodleAccents = 'hand-drawn purple cipher wheels, secret agent glasses, and encrypted text streams';
    } else if (slug.includes('credit-card')) {
      tagline = 'Verify payment algorithms before transaction failures.';
      heroProp = 'a giant 5-foot-tall titanium credit card with a glowing electric purple EMV chip, suspended above a payment terminal verifying Luhn algorithm parity checks';
      humanInteraction = 'a shopper in modern purple outerwear tapping the giant card onto the terminal';
      doodleAccents = 'hand-drawn purple credit card chips, contactless waves, and approved checkmarks';
    } else {
      tagline = 'Total digital fortification for modern applications.';
      heroProp = 'a monumental holographic cyber shield glowing in electric purple and emerald, deflecting incoming security threat darts';
      humanInteraction = 'a developer in a purple hoodie standing confidently behind the impenetrable shield';
      doodleAccents = 'hand-drawn purple forcefields, spark ricochets, and fortress towers';
    }
  }

  // ==========================================
  // 5. TEXT & ENCODING / TEXT UTILITIES (54 items)
  // ==========================================
  else if (category === 'Text & Encoding' || category === 'Text Utilities') {
    if (slug.includes('base64')) {
      tagline = 'Encode binary into universal text streams.';
      heroProp = 'a row of giant 4-foot-tall typographic 3D alphabet letters transforming through a luminous purple refractive glass prism into neat alphanumeric Base64 token blocks';
      humanInteraction = 'a coder in black jeans and an electric purple sweatshirt guiding the letter transformation through the prism';
      doodleAccents = 'hand-drawn purple equal-sign padding (==), binary bits, and token brackets';
    } else if (slug.includes('binary')) {
      tagline = 'Down to the raw metal. Zeroes and ones.';
      heroProp = 'an enormous, 6-foot-tall single letter "A" constructed from thousands of miniature glowing green and electric purple 0s and 1s binary digit bricks';
      humanInteraction = 'a programmer in purple streetwear placing the final binary 1 into the letter structure';
      doodleAccents = 'hand-drawn purple 0s and 1s falling like digital rain, and circuit pathways';
    } else if (slug.includes('word-count') || slug.includes('character-count') || slug.includes('word-density')) {
      tagline = 'Every word carries weight. Count with precision.';
      heroProp = 'an enormous, open leather-bound manuscript notebook resting on the floor, with a floating holographic digital scoreboard in electric purple displaying "WORDS: 1,500 | CHARS: 8,420"';
      humanInteraction = 'a writer in an electric purple sweater resting a giant fountain pen against the open notebook with a satisfied smile';
      doodleAccents = 'hand-drawn purple quill pens, ink droplet splashes, and tally counter marks';
    } else if (slug.includes('case-converter')) {
      tagline = 'Shift perspective. Capitalize on clarity.';
      heroProp = 'two giant side-by-side keyboard keys: a lowercase "a" in matte black and a towering uppercase "A" in vibrant electric purple, with kinetic spring mechanisms underneath';
      humanInteraction = 'a copywriter jumping between the two keys like stepping stones';
      doodleAccents = 'hand-drawn purple Shift arrows, Caps Lock indicator lights, and typography sparks';
    } else if (slug.includes('cleaner') || slug.includes('stripper') || slug.includes('duplicate-lines') || slug.includes('line-break')) {
      tagline = 'Sweep away formatting junk. Pure clean copy.';
      heroProp = 'a giant high-tech robotic vacuum device painted in electric purple sweeping across a floor covered in messy formatting tags, trailing clean, pristine typography in its wake';
      humanInteraction = 'an editor in clean streetwear watching the messy code debris disappear into the purple vacuum';
      doodleAccents = 'hand-drawn purple broom sweeps, clean sparkle stars, and dust clouds';
    } else if (slug.includes('diff') || slug.includes('compare')) {
      tagline = 'Spot every single difference instantly.';
      heroProp = 'two giant 5-foot-tall frosted glass document boards standing side by side, illuminated with neon green laser ribbons on insertions and neon purple on deletions';
      humanInteraction = 'an investigator in a purple jacket pointing a magnifying glass directly at the differing word';
      doodleAccents = 'hand-drawn purple comparison arrows, plus/minus signs (+/-), and highlight boxes';
    } else if (slug.includes('slug')) {
      tagline = 'Clean, readable URLs built for search engines.';
      heroProp = 'a long, clumsy article headline entering an electric purple trimming machine and sliding out onto a highway as a sleek, hyphenated URL slug (`best-online-tools`)';
      humanInteraction = 'an SEO specialist guiding the slug into a giant browser address bar';
      doodleAccents = 'hand-drawn purple dashes (--), browser address bars, and search engine magnifying glasses';
    } else if (slug.includes('lorem-ipsum')) {
      tagline = 'Placeholder prose for flawless layout design.';
      heroProp = 'a classical Roman marble statue pedestal wrapped in glowing purple neon Latin typography scrolls ("Lorem ipsum dolor sit amet...")';
      humanInteraction = 'a graphic designer in streetwear holding an oversized purple ruler against the scroll to check column layout';
      doodleAccents = 'hand-drawn purple laurel wreaths, classical columns, and paragraph marks (¶)';
    } else if (slug.includes('speech-to-text') || slug.includes('text-to-speech')) {
      tagline = 'Voice meets typography in real-time harmony.';
      heroProp = 'a vintage broadcast studio microphone with a glowing electric purple sound diaphragm, where spoken soundwaves instantly solidify into glowing 3D words floating in air';
      humanInteraction = 'a speaker in a purple hoodie speaking passionately into the microphone as glowing cursive words dance around them';
      doodleAccents = 'hand-drawn purple soundwave ripples, music notes, and dialogue bubbles';
    } else if (slug.includes('glitch') || slug.includes('bubble') || slug.includes('small-text') || slug.includes('upside-down')) {
      tagline = 'Break typographic norms with expressive novelty fonts.';
      heroProp = 'a surreal art installation of floating 3D typography undergoing playful distortions: glowing bubble letters, upside-down letters, and chromatic purple glitch scanlines';
      humanInteraction = 'a creator interacting playfully with a floating bubble letter like a balloon';
      doodleAccents = 'hand-drawn purple balloons, glitch lightning bolts, and smiley face doodles';
    } else {
      tagline = 'Sculpt, format, and refine digital prose effortlessly.';
      heroProp = 'an oversized minimalist editorial desk with giant floating typography glyphs and electric purple formatting accessories';
      humanInteraction = 'a modern writer in purple casual wear crafting digital copy';
      doodleAccents = 'hand-drawn purple text highlighting bars and quote marks';
    }
  }

  // ==========================================
  // 6. JSON & DATA / DEVELOPER TOOLS (31 items)
  // ==========================================
  else if (category === 'JSON & Data' || category === 'Developer Tools') {
    if (slug.includes('json') && (slug.includes('beautifier') || slug.includes('validator') || slug.includes('formatter'))) {
      tagline = 'Turn tangled code spaghetti into architectural beauty.';
      heroProp = 'giant 5-foot-tall curly brackets { } in electric purple (#7C3AED), framing an impossibly neat, color-coded, indented hierarchy of floating glowing glass code blocks';
      humanInteraction = 'a software developer in black denim and a purple crewneck stepping onto a neatly indented glass code step like a staircase';
      doodleAccents = 'hand-drawn purple brackets { }, colon colons (:), and syntax validation checkmarks';
    } else if (slug.includes('csv') || slug.includes('tsv') || slug.includes('excel')) {
      tagline = 'Seamless bridge between nested data and tabular grids.';
      heroProp = 'a giant multi-layer JSON code cube unfolding like an origami puzzle into an immaculate, gleaming 3D spreadsheet grid with purple header columns';
      humanInteraction = 'a data analyst in purple streetwear sliding a clean data record into the spreadsheet column';
      doodleAccents = 'hand-drawn purple grid tables, bar chart bars, and conversion arrows';
    } else if (slug.includes('minifier')) {
      tagline = 'Compress code down to pure execution speed.';
      heroProp = 'a giant hydraulic code press labeled "MINIFY" squeezing sprawling 1,000-line code scrolls into a paper-thin, glowing purple microchip ribbon';
      humanInteraction = 'a web performance engineer smiling as they hold up the featherlight, minified code chip';
      doodleAccents = 'hand-drawn purple downward arrows, lightning sparks, and speed tachometers';
    } else if (slug.includes('sql')) {
      tagline = 'Query structured relational databases with absolute precision.';
      heroProp = 'a massive 3D relational database cylinder column in electric purple, with floating SQL query ribbons ("SELECT * FROM tools") pulling glowing record drawers out';
      humanInteraction = 'a database engineer in casual purple clothing inspecting an extracted data drawer';
      doodleAccents = 'hand-drawn purple database cylinders, relational key icons, and table grids';
    } else if (slug.includes('regex')) {
      tagline = 'Find the needle in the data haystack with pattern mastery.';
      heroProp = 'a high-precision optical purple laser sniper sight targeting an exact matching regex pattern token within a massive wall of chaotic alphanumeric text';
      humanInteraction = 'a developer holding the laser aiming apparatus, perfectly highlighting the matched pattern';
      doodleAccents = 'hand-drawn purple crosshair targets, brackets [a-z], and asterisks (*)';
    } else if (slug.includes('crontab') || slug.includes('cron')) {
      tagline = 'Automate recurring tasks like clockwork.';
      heroProp = 'a giant 6-foot mechanical wall clock merged with a calendar wheel, featuring illuminated electric purple cron trigger pins that strike exact scheduled intervals';
      humanInteraction = 'an engineer setting a glowing purple trigger peg into the automated clock face';
      doodleAccents = 'hand-drawn purple clock gears, recurring circular arrows, and alarm bells';
    } else if (slug.includes('curl')) {
      tagline = 'Transform CLI terminal curl requests into clean modern code.';
      heroProp = 'a vintage terminal green-screen monitor projecting a raw curl packet that morphs across a purple beam into a sleek modern async JavaScript Fetch code block';
      humanInteraction = 'a developer catching the clean API code block with both hands';
      doodleAccents = 'hand-drawn purple terminal command prompts ($), HTTP arrows, and API connectors';
    } else if (slug.includes('jwt')) {
      tagline = 'Inspect, verify, and decode JSON Web Tokens.';
      heroProp = 'a three-part floating holographic badge split into Header (coral), Payload (electric purple), and Signature (cyan), locked with a cryptographic seal';
      humanInteraction = 'a backend architect in a purple sweater verifying the payload claims on an inspection pad';
      doodleAccents = 'hand-drawn purple cryptographic tokens, keyholes, and verified stamps';
    } else {
      tagline = 'Equip your developer workflow with high-octane utilities.';
      heroProp = 'an oversized modern developer workstation with glowing code syntax monitors, electric purple mechanical keyboard, and compiler diagnostics';
      humanInteraction = 'a programmer in casual purple streetwear shipping clean code with confidence';
      doodleAccents = 'hand-drawn purple code brackets, bug swatters, and rocket launches';
    }
  }

  // ==========================================
  // 7. CONVERTERS (31 items)
  // ==========================================
  else if (category === 'Converters') {
    if (slug.includes('rgb') || slug.includes('hex') || slug.includes('wheel-color')) {
      tagline = 'Translate between color languages without skipping a hue.';
      heroProp = 'a monumental triangular glass prism split in two: three vibrant light beams (Red, Green, Blue) strike one side and emerge as glowing electric purple hexadecimal codes (#7C3AED)';
      humanInteraction = 'a digital painter in an oversized purple sweater adjusting the prism angle to achieve the exact target tint';
      doodleAccents = 'hand-drawn purple color spectrum arcs, hex hash signs (#), and light ray beams';
    } else if (slug.includes('timestamp')) {
      tagline = 'Turn cryptic Unix timestamps into crystal-clear human dates.';
      heroProp = 'a giant digital counter displaying "1700000000" that gracefully flips over like an airport departure board into "Nov 15, 2023 - 10:13 PM" with purple backlighting';
      humanInteraction = 'a developer resting on an oversized electric purple clock dial watching the epoch time convert';
      doodleAccents = 'hand-drawn purple calendar pages, clock gears, and time-travel vortex swirls';
    } else if (slug.includes('currency') || slug.includes('bitcoin')) {
      tagline = 'Global currency exchange balanced to the decimal.';
      heroProp = 'a monumental balanced scale made of hand-blown glass and titanium: a giant golden coin on one side perfectly balancing a basket of glowing world currency symbols in electric purple';
      humanInteraction = 'a financial trader in a tailored purple blazer observing the exchange rate equilibrium';
      doodleAccents = 'hand-drawn purple currency glyphs ($ € £ ¥ ₹), market ticker charts, and exchange arrows';
    } else if (slug.includes('length') || slug.includes('distance') || slug.includes('area')) {
      tagline = 'Bridge metric and imperial measurements effortlessly.';
      heroProp = 'a giant 8-foot-tall wooden folding carpenter ruler and laser caliper displaying meters on one edge and feet on the other, linked by glowing purple measurement lines';
      humanInteraction = 'an architect in casual purple streetwear measuring an oversized geometric block';
      doodleAccents = 'hand-drawn purple measurement tick marks, dimension arrows, and drafting triangles';
    } else if (slug.includes('weight') || slug.includes('mass')) {
      tagline = 'Precision weight conversion from milligrams to metric tons.';
      heroProp = 'a high-precision laboratory analytical balance scale with polished chrome calibration weights and glowing electric purple mass readouts';
      humanInteraction = 'a scientist in a lab coat with purple accents placing a feather on the scale';
      doodleAccents = 'hand-drawn purple weight plates, balance beams, and kilogram/pound symbols';
    } else if (slug.includes('temperature')) {
      tagline = 'Convert hot and cold across Celsius, Fahrenheit, and Kelvin.';
      heroProp = 'a giant 6-foot glass thermometer displaying dual scales: icy blue liquid on the left rising into boiling electric purple liquid on the right with thermal aura';
      humanInteraction = 'a meteorologist in a purple winter parka checking the temperature transition';
      doodleAccents = 'hand-drawn purple snowflakes, heat flames, and degree symbols (°C / °F)';
    } else if (slug.includes('speed') || slug.includes('pace') || slug.includes('velocity')) {
      tagline = 'From knots to km/h: calculate velocity with zero drag.';
      heroProp = 'a sleek automotive speedometer dial displaying dual calibrations in km/h and mph with an aerodynamic needle pointing into the electric purple redline zone';
      humanInteraction = 'a driver in a purple racing jacket posing beside the oversized speedometer';
      doodleAccents = 'hand-drawn purple velocity streaks, checkered flags, and RPM gauge arcs';
    } else if (slug.includes('roman-numeral')) {
      tagline = 'Ancient Roman numerals translated to modern digits.';
      heroProp = 'a classical Roman marble stone pillar engraved with "MMXXIV" beside a futuristic LED digital display glowing with "2024" in electric purple';
      humanInteraction = 'a historian in streetwear comparing the stone inscription against the digital readout';
      doodleAccents = 'hand-drawn purple Roman numeral glyphs (I, V, X, L, C, D, M) and laurel wreaths';
    } else {
      tagline = 'Transform any scientific or physical unit seamlessly.';
      heroProp = 'a monumental high-tech dual-platform measuring apparatus smoothly converting physical quantities across an illuminated purple bridge';
      humanInteraction = 'a technician in modern purple workwear operating the calibration controls';
      doodleAccents = 'hand-drawn purple conversion arrows and unit symbols';
    }
  }

  // ==========================================
  // 8. WEB & SEO (21 items)
  // ==========================================
  else if (category === 'Web & SEO') {
    if (slug.includes('seo-tags') || slug.includes('meta')) {
      tagline = 'Climb search rankings with precision metadata.';
      heroProp = 'a giant floating 3D web browser window crowned with a golden "#1" rank medal and an electric purple SEO audit score dial reading "100/100"';
      humanInteraction = 'an ambitious founder in an electric purple hoodie standing proudly beside the top-ranked search snippet';
      doodleAccents = 'hand-drawn purple search ranking charts, number 1 trophies, and rocket launches';
    } else if (slug.includes('sitemap') || slug.includes('robots')) {
      tagline = 'Guide search spiders through your website architecture.';
      heroProp = 'a monumental 3D architectural tree structure of a website with glowing purple nodes, inspected by a friendly robotic spider-crawler bot with an electric purple lens';
      humanInteraction = 'a webmaster pointing an illuminated path for the search crawler through the website tree';
      doodleAccents = 'hand-drawn purple spider webs, tree branch nodes, and XML code tags';
    } else if (slug.includes('domain') || slug.includes('whois')) {
      tagline = 'Claim your corner of the internet with the perfect domain.';
      heroProp = 'a giant floating browser address bar showing ".com", ".io", and ".ai" extensions spinning like a slot machine until a winning domain lands with purple fireworks';
      humanInteraction = 'an entrepreneur jumping for joy in a purple jacket having secured the domain';
      doodleAccents = 'hand-drawn purple celebration confetti, web globe icons, and keyhole seals';
    } else if (slug.includes('twitter-card') || slug.includes('open-graph')) {
      tagline = 'Make every social link click irresistible.';
      heroProp = 'a massive 5-foot social media link preview card floating in 3D space with high-impact imagery, bold purple headline typography, and a prominent call-to-action button';
      humanInteraction = 'a social media strategist giving a double thumbs up beside the high-converting card preview';
      doodleAccents = 'hand-drawn purple heart likes, retweet loops, and share arrow doodles';
    } else if (slug.includes('serp')) {
      tagline = 'Preview your search snippet before publishing live.';
      heroProp = 'a life-size realistic Google search results page mockup standing on the studio floor, with the user editing the bold blue title and purple meta description in real-time';
      humanInteraction = 'a content creator in purple streetwear fine-tuning the search snippet text with an oversized keyboard';
      doodleAccents = 'hand-drawn purple magnifying glasses, click cursor arrows, and 5-star review ratings';
    } else {
      tagline = 'Command online visibility and master search algorithm signals.';
      heroProp = 'a high-end web marketing control panel with floating organic traffic analytics charts, rank trackers, and electric purple conversion funnels';
      humanInteraction = 'a digital marketer in purple clothing optimizing the search campaign';
      doodleAccents = 'hand-drawn purple upward growth arrows and traffic telemetry waves';
    }
  }

  // ==========================================
  // 9. CALCULATORS (226 items)
  // ==========================================
  else if (category === 'Calculators') {

    // 9.1 Chronology, Age & Time
    if (slug === 'age-calculator' || slug === 'between-dates-calculator' || slug === 'date-picker-calendar' || slug === 'working-days-calculator' || slug === 'week-number-calculator' || slug === 'leap-year-checker' || slug === 'hours-calculator' || slug === 'countdown-calculator' || slug === 'time-calculator' || slug === 'speed-distance-time-calculator' || slug === 'download-time-calculator') {
      if (slug === 'age-calculator') {
        tagline = 'Time flies — make every milestone count.';
        heroProp = 'a stylish person sitting casually atop a giant 6-foot-tall mechanical flip calendar with electric purple (#7C3AED) casing and bold white numbers, standing next to an enormous human-sized hourglass made of hand-blown frosted glass filled with glowing electric purple sand';
        humanInteraction = 'a person in modern purple casualwear looking at age milestone chips illuminated at the base of the hourglass';
        doodleAccents = 'playful hand-drawn purple star and clock doodle scribbles floating in the air';
      } else if (slug === 'download-time-calculator') {
        tagline = 'Stop staring at spinning wheels. Know exact download ETA.';
        heroProp = 'a giant 5-foot high-speed fiber optic data cable pouring glowing purple data streams into an oversized hard drive with a progress bar reading "99% - 3 Seconds Left"';
        humanInteraction = 'an excited gamer in a purple gaming hoodie with headphones watching the progress bar fill up';
        doodleAccents = 'hand-drawn purple lightning speed bolts, downloading arrows, and WiFi wave arcs';
      } else {
        tagline = 'Measure the distance between two dates with total accuracy.';
        heroProp = 'two monumental illuminated calendar date pillars (Start Date & End Date) connected by a luminous purple suspension bridge with floating numeric day tokens';
        humanInteraction = 'a traveler in a purple jacket walking across the date bridge, counting the days in between';
        doodleAccents = 'hand-drawn purple calendar grids, countdown numerals, and clock faces';
      }
    }

    // 9.2 Academic & Grades
    else if (slug === 'gpa-calculator' || slug === 'cgpa-calculator' || slug === 'attendance-calculator' || slug === 'final-grade-calculator' || slug === 'marks-percentage-calculator') {
      tagline = 'Aim for the top. Calculate your GPA trajectory.';
      heroProp = 'a giant 5-foot graduation mortarboard cap in electric purple resting beside a towering report card displaying a perfect "4.0 GPA / A+" in glowing golden neon';
      humanInteraction = 'a happy student in streetwear with an electric purple varsity jacket holding an oversized diploma';
      doodleAccents = 'hand-drawn purple A+ stamps, graduation tassels, and celebration stars';
    }

    // 9.3 Lifestyle, Love & Social
    else if (slug === 'love-calculator' || slug === 'wedding-budget-calculator' || slug === 'split-bill-calculator' || slug === 'tip-calculator' || slug === 'shoe-size-converter') {
      if (slug === 'love-calculator') {
        tagline = 'Match compatibility, chemistry, and love probability.';
        heroProp = 'two enormous glowing neon heart halves (one soft rose, one electric purple) locking together like puzzle pieces on a high-tech love compatibility scanner reading "99% MATCH"';
        humanInteraction = 'a couple in matching stylish purple knit sweaters holding hands in front of the glowing compatibility heart';
        doodleAccents = 'hand-drawn purple Cupid arrows, floating heart bubbles, and love sparkles';
      } else if (slug === 'wedding-budget-calculator') {
        tagline = 'Plan your dream wedding without budget panic.';
        heroProp = 'two oversized interlocking rose gold and purple wedding rings resting on an elegant white marble planning desk beside a luxury budget checklist with categorized expense tiers';
        humanInteraction = 'a couple in modern elegant attire planning their wedding with an electric purple checklist tablet';
        doodleAccents = 'hand-drawn purple floral blossoms, champagne flutes, and ring sparkles';
      } else if (slug === 'shoe-size-converter') {
        tagline = 'The perfect shoe fit across US, UK, and EU standards.';
        heroProp = 'a giant designer sneaker in white and electric purple resting on an oversized optical shoe sizing scale comparing US 10, UK 9, and EU 44 calibrations';
        humanInteraction = 'a sneakerhead in streetwear checking the shoe measurement caliper';
        doodleAccents = 'hand-drawn purple shoelaces, sneaker silhouettes, and measurement rulers';
      } else {
        tagline = 'Fair shares, zero awkward dining bill moments.';
        heroProp = 'an oversized 4-foot restaurant receipt sitting on a marble table with floating electric purple tip coins divided equally into four neat stacks';
        humanInteraction = 'a group of friends in casual streetwear smiling as they pick up their equal share tokens';
        doodleAccents = 'hand-drawn purple dining forks, tip percentage tags (15%, 20%), and coin stacks';
      }
    }

    // 9.4 Health & Fitness
    else if (['bmi-calculator', 'bmr-calculator', 'calorie-calculator', 'macro-calculator', 'calories-burned-calculator', 'weight-loss-calculator', 'body-fat-calculator', 'ideal-weight-calculator', 'lean-body-mass-calculator', 'waist-to-hip-ratio-calculator', 'one-rep-max-calculator', 'target-heart-rate-calculator', 'vo2-max-calculator', 'sleep-calculator', 'water-intake-calculator', 'protein-calculator', 'pregnancy-due-date-calculator', 'pregnancy-week-calculator', 'ovulation-calculator', 'conception-calculator', 'period-calculator', 'pregnancy-weight-gain-calculator', 'carbohydrate-calculator', 'fat-intake-calculator', 'egfr-calculator', 'body-surface-area-calculator', 'blood-alcohol-bac-calculator', 'child-height-predictor'].includes(slug)) {
      if (slug === 'bmi-calculator' || slug === 'body-fat-calculator' || slug === 'ideal-weight-calculator') {
        tagline = 'Understand your body metrics with total balance.';
        heroProp = 'a massive 5-foot-wide circular frosted glass smart scale with an illuminated electric purple LED metric ring, encircled by an oversized flexible yellow-and-purple measuring tape';
        humanInteraction = 'an athlete in modern purple athletic wear stepping confidently onto the smart scale with an energized posture';
        doodleAccents = 'hand-drawn purple wellness curves, heart pulse beats, and healthy checkmarks';
      } else if (slug === 'water-intake-calculator') {
        tagline = 'Hydrate your potential. Calculate your daily water quota.';
        heroProp = 'an enormous 6-foot glass water bottle filled with crystal-pure mineral water with illuminated electric purple hydration milestone lines and floating water droplet prisms';
        humanInteraction = 'a runner in a purple athletic singlet holding a glass of pure water beside the giant bottle';
        doodleAccents = 'hand-drawn purple water ripples, splash droplets, and hydration battery bars';
      } else if (slug === 'sleep-calculator') {
        tagline = 'Wake up refreshed. Master 90-minute sleep cycles.';
        heroProp = 'a surreal moonlit minimalist bedroom scene with a giant floating neon purple crescent moon and a glowing circadian sleep cycle wave showing 5 perfect 90-minute REM intervals';
        humanInteraction = 'a person in comfortable purple loungewear resting peacefully on a cloud-like mattress';
        doodleAccents = 'hand-drawn purple Zzz sleeping letters, stars, and alarm clock bells';
      } else if (slug === 'one-rep-max-calculator' || slug === 'vo2-max-calculator') {
        tagline = 'Push your personal records safely and methodically.';
        heroProp = 'a heavy Olympic barbell loaded with massive chrome bumper plates and electric purple collar clamps, resting beside a glowing digital athletic power readout';
        humanInteraction = 'a powerlifter in purple gym gear applying chalk to their hands with intense focus';
        doodleAccents = 'hand-drawn purple flexed biceps, barbell weight plates, and PR trophies';
      } else {
        tagline = 'Nourish and balance your body with data-backed nutrition.';
        heroProp = 'a clean Scandinavian wellness table with giant minimalist geometric food blocks (protein gold, avocado green, purple berry) balanced beside a daily calorie gauge';
        humanInteraction = 'a health enthusiast in purple athleisure assembling their daily macro plan';
        doodleAccents = 'hand-drawn purple heartbeats, calorie flames, and nutrition badges';
      }
    }

    // 9.5 Automotive & Engineering
    else if (['fuel-cost-calculator', 'mileage-calculator', 'car-depreciation-calculator', 'road-trip-cost-calculator', 'tyre-size-calculator', 'horsepower-calculator', 'concrete-calculator', 'brick-calculator', 'tile-calculator', 'paint-calculator', 'square-footage-calculator', 'stair-calculator', 'ac-tonnage-calculator', 'voltage-drop-calculator', 'resistor-color-code-calculator', 'solar-rooftop-calculator', 'electricity-bill-calculator', 'carbon-footprint-calculator', 'watts-to-amps-calculator', 'kva-to-kw-calculator', 'ohms-law-calculator', 'inverter-battery-backup-calculator'].includes(slug) || slug.startsWith('ev-')) {
      if (slug === 'resistor-color-code-calculator') {
        tagline = 'Decode resistor color bands with zero guesswork.';
        heroProp = 'a giant 4-foot ceramic electronic resistor lying on an engineering workbench displaying vibrant colored bands (gold, electric purple, red, brown) alongside massive digital multimeter probes';
        humanInteraction = 'an electrical engineer in a purple lab coat holding a giant multimeter probe against the resistor terminal';
        doodleAccents = 'hand-drawn purple Ohm symbols (Ω), electrical schematics, and spark doodles';
      } else if (slug === 'ac-tonnage-calculator') {
        tagline = 'Find the exact cooling tonnage for maximum comfort.';
        heroProp = 'an architectural 3D cutaway of a modern living room with an oversized sleek wall air conditioner emitting cool, translucent electric purple aerodynamic airflow currents into the space';
        humanInteraction = 'a homeowner in a purple sweater lounging comfortably on a modern sofa enjoying the perfect climate';
        doodleAccents = 'hand-drawn purple snowflakes, cool breeze swirls, and thermometer dials';
      } else if (slug === 'tyre-size-calculator') {
        tagline = 'Compare tyre dimensions, sidewall height, and speedometer offset.';
        heroProp = 'two massive alloy car wheels and low-profile sports tires side-by-side with oversized neon purple calipers comparing diameter, aspect ratio, and rim width';
        humanInteraction = 'an automotive technician in purple mechanics overalls inspecting the tire tread alignment';
        doodleAccents = 'hand-drawn purple tire tread tracks, tachometer speedometers, and wheel rims';
      } else if (slug.startsWith('ev-')) {
        tagline = 'Compare EV charging costs versus petrol down to the penny.';
        heroProp = 'a sleek futuristic electric car connected to an ultra-modern glowing electric purple charging pedestal, alongside a traditional petrol pump showing cost savings telemetry';
        humanInteraction = 'an EV owner in a modern purple jacket unplugging the glowing charger with a confident smile';
        doodleAccents = 'hand-drawn purple electric plugs, battery charging bars, and green fuel pump savings';
      } else {
        tagline = 'Calculate structural materials and specifications with precision.';
        heroProp = 'an architect drafting desk with giant modular masonry bricks, ceramic tiles, and blueprints annotated with glowing purple laser dimension markers';
        humanInteraction = 'a builder in a purple hardhat checking building measurements with a digital laser level';
        doodleAccents = 'hand-drawn purple blueprint grids, brick patterns, and calculation checkmarks';
      }
    }

    // 9.6 Math, Geometry & Statistics
    else if (['fraction-calculator', 'lcm-and-gcf-calculator', 'prime-number-checker', 'exponent-calculator', 'logarithm-calculator', 'quadratic-equation-solver', 'pythagorean-theorem-calculator', 'triangle-calculator', 'circle-calculator', 'permutation-and-combination-calculator', 'ratio-calculator', 'rounding-calculator', 'scientific-notation-converter', 'percentage-calculator', 'average-calculator', 'scientific-calculator', 'basic-calculator', 'long-division-calculator', 'big-number-calculator', 'binary-calculator', 'hex-calculator', 'area-calculator', 'volume-calculator', 'surface-area-calculator', 'slope-calculator', 'distance-calculator', 'number-sequence-calculator', 'percent-error-calculator', 'standard-deviation-calculator', 'probability-calculator', 'z-score-calculator', 'confidence-interval-calculator', 'p-value-calculator', 'sample-size-calculator', 'matrix-calculator', 'half-life-calculator', 'density-calculator', 'molecular-weight-calculator', 'molarity-calculator', 'heat-index-calculator'].includes(slug)) {
      if (slug === 'percentage-calculator' || slug === 'percent-error-calculator') {
        tagline = 'Percentages decoded. Fast, simple, and error-free.';
        heroProp = 'a monumental 5-foot-tall frosted glass percentage symbol (%) glowing with electric purple light, resting on a reflective white pedestal with interactive proportional fraction segments';
        humanInteraction = 'a student in a purple hoodie leaning casually against the giant % symbol';
        doodleAccents = 'hand-drawn purple pie chart wedges, fraction bars, and math sparkles';
      } else if (slug === 'pythagorean-theorem-calculator' || slug === 'triangle-calculator') {
        tagline = 'Unlock geometric relationships with ancient mathematical elegance.';
        heroProp = 'a monumental right-angled triangle sculpture with glowing purple volumetric square blocks extending from its sides illustrating a² + b² = c²';
        humanInteraction = 'a geometry enthusiast in purple streetwear measuring the hypotenuse with a laser tape';
        doodleAccents = 'hand-drawn purple right-angle squares, Greek math symbols (θ), and drafting compasses';
      } else if (slug === 'probability-calculator' || slug === 'z-score-calculator' || slug === 'standard-deviation-calculator' || slug === 'confidence-interval-calculator') {
        tagline = 'Map uncertainty into a bell curve of absolute clarity.';
        heroProp = 'a luminous 3D Gaussian normal distribution bell curve hovering over the floor, with shaded confidence intervals glowing in electric purple and sigma standard deviation markers';
        humanInteraction = 'a statistician in a tailored purple blazer analyzing the statistical distribution';
        doodleAccents = 'hand-drawn purple bell curves, sigma symbols (σ), and probability dice';
      } else {
        tagline = 'Master complex formulas with elegant computational power.';
        heroProp = 'a golden ratio logarithmic spiral rendered in glowing purple laser ribbons, surrounded by floating mathematical glyphs (∑, √, π, ∫) and clean 3D coordinate planes';
        humanInteraction = 'a mathematician in modern purple attire writing formulas on an invisible glass board';
        doodleAccents = 'hand-drawn purple math glyphs, square roots (√), and infinity symbols (∞)';
      }
    }

    // 9.7 Financial & Investments (All remaining calculators)
    else {
      if (['sip-calculator', 'step-up-sip-calculator', 'lumpsum-calculator', 'swp-calculator', 'cagr-calculator', 'xirr-calculator', 'mutual-fund-returns-calculator', 'wealth-growth-calculator', 'compound-interest-calculator'].includes(slug)) {
        tagline = 'Harness the eighth wonder of the world: compound wealth.';
        heroProp = 'a magnificent 3D ascending financial compound interest growth mountain with glowing milestone markers, gleaming gold coins stacking progressively higher, and an exponential purple trajectory curve';
        humanInteraction = 'an investor in an electric purple suit standing at the summit of the growth mountain looking toward financial freedom';
        doodleAccents = 'hand-drawn purple upward growth arrows, exponential curves, and gold coin stacks';
      } else if (['loan-emi-calculator', 'home-loan-emi-calculator', 'car-loan-emi-calculator', 'personal-loan-emi-calculator', 'down-payment-calculator', 'home-affordability-calculator'].includes(slug)) {
        tagline = 'Homeownership within reach. Plan your monthly mortgage with ease.';
        heroProp = 'a miniature architectural dream house in modern white and glass, sitting on one pan of an oversized financial balance scale against a neat stack of purple monthly EMI payment chips';
        humanInteraction = 'a young couple in modern purple outfits holding the keys to their dream home with broad smiles';
        doodleAccents = 'hand-drawn purple house keys, roof outlines, and mortgage percentage tags';
      } else if (['income-tax-calculator', 'gst-calculator', 'tds-calculator', 'capital-gains-tax-calculator', 'hra-calculator'].includes(slug)) {
        tagline = 'Take control of your taxes. Maximize deductions legally.';
        heroProp = 'an organized executive desk with an illuminated tax deduction tier staircase in electric purple, with a golden calculator calculating maximum tax savings';
        humanInteraction = 'a smart professional in purple executive wear giving a thumbs-up next to their zero-penalty tax filing ledger';
        doodleAccents = 'hand-drawn purple deduction shields, tax refund checks, and approved stamps';
      } else if (['stock-average-calculator', 'portfolio-return-calculator', 'dividend-yield-calculator', 'brokerage-calculator', 'crypto-profit-calculator', 'bitcoin-unit-converter'].includes(slug)) {
        tagline = 'Average down, build conviction, and optimize portfolio returns.';
        heroProp = 'a glowing holographic stock candlestick chart with intense green upward momentum bars and an electric purple average cost line cutting horizontally through the trend';
        humanInteraction = 'a confident market investor in casual purple streetwear holding a digital trading tablet showing profitable returns';
        doodleAccents = 'hand-drawn purple bull horns, candlestick charts, and profit percentage badges';
      } else if (['retirement-calculator', 'fire-calculator', 'coast-fire-calculator', 'financial-freedom-calculator', 'pension', 'annuity', 'ppf-calculator', 'nps-calculator'].some(k => slug.includes(k))) {
        tagline = 'Retire on your own terms. Freedom is a number.';
        heroProp = 'a symbolic minimalist beach lounger chair under a sleek architectural palm tree beside an illuminated retirement countdown meter reading "FINANCIALLY FREE" with glowing purple energy bars';
        humanInteraction = 'a relaxed person in a purple linen shirt sipping a drink on the lounger with their laptop beside them';
        doodleAccents = 'hand-drawn purple palm leaves, sunshine rays, and cocktail glasses';
      } else {
        tagline = 'Master financial metrics and take command of your money.';
        heroProp = 'a high-end financial analytical station featuring glowing 3D bar graphs, gold currency tokens, and precision return-on-investment gauges in electric purple';
        humanInteraction = 'a financial planner in modern purple attire presenting a winning balance sheet';
        doodleAccents = 'hand-drawn purple currency tokens and growth percentage rings';
      }
    }
  }

  // ==========================================
  // 10. MISCELLANEOUS (10 items)
  // ==========================================
  else {
    if (slug.includes('dice')) {
      tagline = 'Roll the odds. Pure transparent randomness.';
      heroProp = 'two oversized 3-foot translucent acrylic dice in electric purple with glowing white pips, caught mid-roll across a pristine white studio floor with dynamic motion blur';
      humanInteraction = 'a tabletop player in a purple hoodie throwing the giant dice with excitement';
      doodleAccents = 'hand-drawn purple lucky stars, rolling motion trails, and dice pips';
    } else if (slug.includes('coin')) {
      tagline = 'Heads or tails: settle the debate in one flip.';
      heroProp = 'a giant 4-foot golden coin with an embossed electric purple crest, frozen mid-air at the absolute peak of its spinning flip, casting dual holographic heads and tails crests';
      humanInteraction = 'a referee in a purple athletic shirt looking up with intense anticipation at the spinning coin';
      doodleAccents = 'hand-drawn purple spin spirals, shine stars, and question marks (? / !)';
    } else if (slug.includes('aim') || slug.includes('trainer')) {
      tagline = 'Sharpen reflexes and dominate competitive targets.';
      heroProp = 'a futuristic esports aim-training range with floating concentric neon purple crosshair targets and laser-tracking trajectory beams';
      humanInteraction = 'a competitive gamer in a purple esports jersey with ultra-fast mouse precision clicking down the bullseye';
      doodleAccents = 'hand-drawn purple crosshairs, bullseye rings, and reflex speed scores';
    } else if (slug.includes('timer') || slug.includes('stopwatch')) {
      tagline = 'Precision countdown down to the millisecond.';
      heroProp = 'a giant aerodynamic digital stopwatch sculpted from titanium and curved glass, showing a razor-sharp elapsed time readout in a glowing purple neon arc';
      humanInteraction = 'a coach in an electric purple tracksuit pressing the top stopwatch button with pinpoint timing';
      doodleAccents = 'hand-drawn purple timer bells, hourglass sand swirls, and stopwatch ticks';
    } else {
      tagline = 'Interactive digital utilities designed to make life simpler.';
      heroProp = 'a playful high-tech digital playground with giant floating utility tokens, precision dials, and sleek electric purple gadgets';
      humanInteraction = 'a creator in purple streetwear enjoying the interactive digital space';
      doodleAccents = 'hand-drawn purple sparkles, switches, and utility icons';
    }
  }

  // Standardized High-Contrast Editorial Prompt Assembly
  const fullPrompt = `Surreal conceptual editorial photography for "${title}". Tagline concept: "${tagline}". Featuring ${heroProp}. In the scene, ${humanInteraction}. Minimalist bright white studio cyclorama background with soft, natural contact floor shadows. High contrast with our brand color electric purple (#7C3AED) as the dominant hero accent color against clean monochromatic whites, greys, and black elements. Playful ${doodleAccents} floating in mid-air. Ultra-sharp commercial fashion and product photography, medium format Hasselblad 100mm lens, studio strobe lighting, hyper-realistic textures, clean uncluttered composition, 8k resolution, cinematic depth of field, 16:9 banner aspect ratio.`;

  const negativePrompt = `blurry, low resolution, deformed anatomy, extra fingers, text watermark, amateur photography, noisy background, cluttered composition, oversaturated, ugly artifacts, dark muddy lighting`;

  const midjourneyCmd = `/imagine prompt: ${fullPrompt} --ar 16:9 --style raw --v 6.0`;

  return {
    index: index + 1,
    title,
    category,
    description,
    toolSlug,
    tagline,
    heroProp,
    humanInteraction,
    doodleAccents,
    fullPrompt,
    negativePrompt,
    midjourneyCmd
  };
}

console.log('Generating surreal conceptual prompts for all 449 articles...');
const conceptList = articles.map((a, i) => createConceptPrompt(a, i));

// Check samples
console.log('\n--- VERIFY SAMPLES ---');
[0, 15, 40, 115, 250, 448].forEach(idx => {
  const p = conceptList[idx];
  console.log(`[#${p.index}] ${p.title} (${p.category})`);
  console.log(`   Tagline: "${p.tagline}"`);
  console.log(`   Hero Prop: ${p.heroProp.slice(0, 80)}...`);
});

fs.writeFileSync(path.join(__dirname, 'concept_prompts.json'), JSON.stringify(conceptList, null, 2));
console.log('\nWrote concept_prompts.json with', conceptList.length, 'items!');
