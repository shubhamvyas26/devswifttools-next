/** Guides for the image (src/lib/tools/image.ts) and file (src/lib/tools/files.ts) modules. Each claim matches the tool's code. */
import type { G } from './index.ts';

type QA = [string, string];
const PRIVATE: QA = ['Are my images uploaded?', 'No. Each image is decoded, edited and encoded by your browser in this tab. Nothing is sent to a server, and closing the tab discards everything.'];
const PRIVATE_FILE: QA = ['Are my files uploaded?', 'No. Files are read with your browser\'s File API inside this tab and never leave your device.'];
const BATCH: QA = ['Can I do several images at once?', 'Yes. Drop as many as you like. They are processed one after another, and Download all saves every result in one ZIP.'];
const META: QA = ['Is the photo\'s EXIF data kept?', 'No. The image is redrawn and re-encoded, which drops EXIF, GPS and other metadata. Camera rotation is applied to the pixels first, so the photo stays upright.'];
const FORMAT: QA = ['Which format is the result?', 'The same as the original for PNG, JPEG and WebP. Other inputs (GIF, BMP, AVIF, SVG) are saved as PNG. Where a Format option exists you can choose PNG, JPEG or WebP instead.'];
const DROP = 'Drop one or more images on the left, or click to choose them.';
const SAVE = 'Download the result, or press Download all for a ZIP.';
const img = (intro: string, step: string, good: string[], faqs: QA[], extra: QA[] = [BATCH, PRIVATE]): G => [intro, [DROP, step, SAVE], good, [...faqs, ...extra]];

// ---------- basics ----------
const compress = img(
  'Make JPEG, PNG and WebP images smaller by re-encoding them at a lower quality, and optionally shrinking oversized ones. Each result shows how much smaller it got. If a file can\'t be made smaller, you get the original back instead of a bigger copy.',
  'Drop your images. They are saved as WebP at 75% quality by default, which suits most photos. Pick JPEG or PNG instead if an app needs that format, and choose a max size if the images are larger than they will ever be shown.',
  ['Photos for websites, blogs and shops', 'Email attachments under a size limit', 'Making screenshots lighter'],
  [['Which quality should I use?', 'For photos, 70–80% is usually indistinguishable from the original at a fraction of the size. Below 60% you start to see blocky artifacts around edges and text.'],
    ['Why didn\'t my PNG get smaller?', 'If you set the format to PNG or Same as original, the quality slider has no effect: PNG is lossless. Keep the default WebP (it keeps transparency) or choose JPEG to really shrink it.'],
    ['What gives the smallest files?', 'WebP is typically 25–35% smaller than JPEG at the same visual quality and supports transparency. Picking a smaller max size also helps a lot: halving the width cuts the pixels by four.'], META],
);
const TRANSPARENT: QA = ['What happens to transparency?', 'PNG and WebP keep it. JPEG has no transparency, so transparent areas are filled with the background color you choose (white by default).'];
const NO_ENCODER: QA = ['What if my browser can\'t write the format?', 'If the browser has no encoder for it (some browsers can\'t write WebP), the image is saved as PNG and the result says so.'];
const convert = (from: string, to: string, why: string, extra: QA[] = []): G => img(
  `Convert ${from} to ${to} in your browser. ${why}`,
  `Check that Convert to is set to ${to}${to === 'PNG' ? '' : ' and adjust the quality if you like'}.`,
  [`Getting ${to} files for apps or sites that need them`, 'Converting a whole batch at once', 'Working offline with private images'],
  [...extra, TRANSPARENT, NO_ENCODER, META],
);
const convertAny = img(
  'Convert images between PNG, JPEG and WebP in your browser: one file or a whole batch. Any image your browser can open (GIF, BMP, AVIF, SVG, ICO…) can be the input. Each result shows its new size next to the original\'s.',
  'Pick the target format, set the quality for JPEG and WebP, and the background color JPEG uses where the image is transparent.',
  ['Getting WebP for faster websites', 'Turning screenshots into small JPEGs', 'Converting a folder of mixed formats'],
  [['Which format should I choose?', 'WebP for the web (small, keeps transparency), JPEG for photos that must open everywhere, PNG for screenshots, logos and anything you will edit again.'], TRANSPARENT, NO_ENCODER, META],
);
const AVIF: QA = ['My AVIF file won\'t open. Why?', 'Decoding happens in your browser, so it needs AVIF support: current Chrome, Edge, Firefox and Safari 16.4+ have it. Older browsers show an error for the file.'];
const resize = img(
  'Resize images to an exact width and height in pixels, or by a percentage. Fit inside keeps the proportions within the box, Crop to fill fills the box exactly and trims the overflow, and Stretch forces the size. Downscaling is done in steps for sharp, alias-free results.',
  'Enter a width (and a height, or 0 to keep the ratio), choose px or %, and pick how to fit.',
  ['Website and blog images at a set width', 'Profile pictures and thumbnails', 'Meeting upload size limits'],
  [['How do I keep the aspect ratio?', 'Leave Height at 0: the height is calculated from the width. Or enter both and use Fit inside, which keeps the ratio within that box.'],
    ['Can I make an image bigger?', 'Yes, enter a larger size. Enlarging can\'t add detail, so expect a softer image.'],
    ['What does % do?', 'Width becomes a percentage of the original, so 50 halves both sides. Enter a height % as well to scale the sides differently.'], FORMAT, META],
);
const crop = img(
  'Crop images to a standard aspect ratio (1:1, 4:3, 16:9, 4:5 and more), to a circle, or to exact pixel coordinates. Choose which part to keep with Focus and zoom in to crop tighter.',
  'Pick an aspect, a focus point (Center, Top, Bottom left…) and a zoom. For Custom px, enter left, top, width and height in pixels.',
  ['Square images for social media', '16:9 thumbnails and banners', 'Cropping the same area from many screenshots'],
  [['How do I crop exact pixels?', 'Choose Custom px and type four numbers: left, top, width, height. A crop that runs past the edge is trimmed to the image.'],
    ['What does Zoom do?', 'At 100% the crop is the largest box of that ratio that fits. 200% takes a box half as wide and high, placed by the focus point.'],
    ['Why is the circle crop a PNG?', 'The corners outside the circle are transparent, and only PNG keeps that reliably.'], META],
);
const rotate = img(
  'Rotate images by 90°, 180° or any angle, and flip them horizontally or vertically. With a custom angle, the canvas grows so no corner is cut off.',
  'Choose a rotation (or Custom angle and set the degrees) and an optional flip.',
  ['Fixing sideways phone photos', 'Mirroring selfies and scans', 'Straightening a slightly tilted scan'],
  [['What fills the corners at a custom angle?', 'They are transparent in PNG and WebP. In a JPEG they become white, because JPEG has no transparency.'],
    ['Is rotating lossless?', 'The pixels are redrawn and re-encoded. PNG stays lossless; JPEG is re-encoded at high quality, which is invisible for one rotation.'], META],
);
const batch = img(
  'Process many images with the same settings in one go: limit the size, crop to a ratio, rotate, flip, convert the format and set the quality. Add a suffix to the names to keep originals apart.',
  'Set only what you need: Max width/height (0 = keep), Crop to, Rotate, Flip, Format and Quality.',
  ['Preparing a folder of product photos', 'Converting a photo dump to WebP', 'Making uniform thumbnails'],
  [['In what order are the steps applied?', 'Crop first, then rotate and flip, then the size limit, then encoding. The size limit never enlarges an image.'],
    ['How many images can I process?', 'As many as your browser\'s memory allows. Images are handled one at a time, so hundreds of photos work on a normal laptop.'], FORMAT, META],
  [PRIVATE],
);
const editor = img(
  'A complete photo editor in one form: brightness, contrast, saturation, hue, warmth, blur, sharpen and vignette, plus crop, rotate, flip, resize and the export format. The result updates as you move a slider.',
  'Adjust the sliders and geometry options; the result updates after each change.',
  ['Quick fixes to a photo before posting', 'Editing on a computer without photo software', 'Exporting a photo at a set width and format'],
  [['In what order are the edits applied?', 'Geometry first (crop, rotate, flip, resize), then brightness, contrast, saturation, hue, warmth, blur, sharpen and vignette. Sliders at their neutral value are skipped.'],
    ['What does Warmth do?', 'Positive values add red and remove blue for a warmer, golden look; negative values do the opposite for a cooler, blue look.'], FORMAT, META],
  [PRIVATE],
);
const split = img(
  'Cut an image into a grid of equal tiles: 3 × 3 for an Instagram grid, 3 × 1 for a carousel, or any layout up to 12 × 12. Tiles are named by row and column.',
  'Set the number of columns and rows.',
  ['Instagram grid posts and carousels', 'Printing a large image on several pages', 'Cutting a sprite sheet into frames'],
  [['What if the size doesn\'t divide evenly?', 'Edges are rounded to whole pixels, so some tiles may be one pixel larger. Nothing is lost or overlapped.'],
    ['In what order are the tiles named?', 'name-r1-c1, name-r1-c2… row by row from the top left.'], FORMAT],
);
const combine = (lead: string): G => [
  `${lead} Join two or more images vertically, horizontally or in a grid, with an optional gap and background color. With Make sizes match, each image is scaled to the first one's width (stacked) or height (side by side).`,
  ['Drop the images in the order to join them; use ↑ to reorder.', 'Pick Vertical, Horizontal or Grid, and set the gap and background.', 'Download the combined PNG.'],
  ['Long screenshots of a page or chat', 'Before-and-after comparisons', 'Simple collages and grids'],
  [['What size is the result?', 'Stacked: as wide as the first image (or the widest, without matching). Grid: every cell is the size of the first image, and others are fitted inside their cell.'],
    ['Can I add space between images?', 'Yes, set Gap px. The gap shows the background color.'], PRIVATE],
];
const contact = img(
  'Lay out many images as a grid of thumbnails with their file names, like a photographer\'s contact sheet. Good for reviewing a batch at a glance or sending a quick overview.',
  'Set the number of columns, the thumbnail width and the background, and choose whether to show file names.',
  ['Reviewing a photo shoot', 'Sending a client an overview of options', 'Printing an index of a folder of images'],
  [['What format is the sheet?', 'A JPEG at 90% quality, which keeps a big sheet of photos small.'], ['How are thumbnails sized?', 'Each sits in a 4:3 box of the width you choose, scaled to fit without cropping. Long names are shortened with …']],
  [PRIVATE],
);
const compare: G = [
  'Compare two images pixel by pixel. Every pixel that differs by more than the tolerance is shown in red on a faded copy of the first image, with a count and percentage of changed pixels. Useful for spotting tiny changes the eye misses.',
  ['Drop the original first, then the changed image.', 'Set a tolerance (2% ignores compression noise) and choose Difference or Side by side.', 'Read the summary and download the difference image.'],
  ['Visual regression checks of screenshots', 'Checking whether two exports really match', 'Spot-the-difference between design versions'],
  [['What does tolerance mean?', 'The largest per-channel change (as % of 255) still treated as equal. 0% flags any change at all; a few % ignores JPEG noise.'],
    ['What if the images are different sizes?', 'The second is scaled to the first image\'s size before comparing, and the summary says so.'], PRIVATE],
];
const viewer: G = [
  'Open images and see their key facts: type, file size, bits per pixel, dimensions, megapixels, aspect ratio, whether they have transparency, their average color and the file date.',
  ['Drop one or more images.', 'Read the details and see each image in the results.', 'Use EXIF Viewer for camera and location data.'],
  ['Checking an image before using it', 'Finding the aspect ratio of an image', 'Spotting needlessly heavy files (high bits per pixel)'],
  [['What does bits per pixel tell me?', 'How much file size each pixel costs. Well-compressed photos are around 1–3; much higher means an uncompressed or poorly compressed file worth optimizing.'],
    ['Which formats open?', 'Whatever your browser can decode: PNG, JPEG, WebP, GIF, BMP, SVG and ICO everywhere; AVIF and HEIC depend on the browser.'], PRIVATE],
];
const base64: G = [
  'Encode images as Base64 so you can embed them in HTML, CSS, Markdown or JSON without a separate file. Choose a data URI, plain Base64, or a ready-made <img> tag, CSS background or Markdown image.',
  ['Drop one or more images.', 'Choose the output form.', 'Copy the text into your code.'],
  ['Inlining small icons in CSS or HTML emails', 'Embedding images in JSON or config', 'Single-file HTML pages'],
  [['Should I inline big images?', 'No. Base64 is about 33% larger than the file, can\'t be cached separately and blocks rendering. Inline icons and tiny images only; the tool warns above 100 KB.'],
    ['How do I turn Base64 back into an image?', 'Use the Base64 to Image tool.'], PRIVATE],
];

// ---------- converters ----------
const ico = img(
  'Pack an image into a Windows .ico file that holds several sizes at once (16, 32, 48 and 256 px by default). Non-square images are centred on a transparent square.',
  'Edit the list of sizes if you need others (8 to 256 px).',
  ['Favicons and Windows app icons', 'Desktop shortcut icons'],
  [['Which sizes should a favicon.ico have?', '16, 32 and 48 px cover browsers and Windows. 256 px is used for large Windows icons. Use Favicon Generator for a complete favicon set.'],
    ['What is inside the file?', 'One PNG per size, the format Windows Vista and later and all browsers read.']],
);
const gifMaker: G = [
  'Make an animated GIF from a set of images. Set the delay between frames, the width and whether it loops. Each frame gets its own 256-color palette for the best quality GIF allows.',
  ['Drop the frames in order; use ↑ to reorder them.', 'Set the frame delay, width, loop and background.', 'Download animation.gif.'],
  ['Simple animations and slideshows', 'Showing a UI flow from screenshots', 'Reaction GIFs from photos'],
  [['How do I make it play faster?', 'Lower the frame delay. Below 20 ms, many browsers slow GIFs down, so 20 ms is the minimum here.'],
    ['Why does my GIF have color banding?', 'GIF allows only 256 colors per frame, so smooth gradients and photos band. That is a limit of the format; for photos, a video looks better.'],
    ['What if the images are different sizes?', 'Every frame has the first image\'s proportions at the width you choose; other images are fitted inside on the background color.'], PRIVATE],
];
const gifFrames: G = [
  'Split an animated GIF into its frames and save each one as a PNG, with its delay. Frames are fully composited, so each PNG looks exactly like that moment of the animation.',
  ['Drop a GIF.', 'Optionally keep only every Nth frame for long animations.', 'Download frames one by one, or all as a ZIP.'],
  ['Editing a single frame of a GIF', 'Making a sprite sheet from an animation', 'Picking the best still from a reaction GIF'],
  [['Why do some frames look the same?', 'GIFs often hold a frame for longer by repeating it, or change only a small area. The delay in each result\'s note shows how long it is shown.'],
    ['Is there a frame limit?', '400 images per run. For longer GIFs, keep every 2nd or 3rd frame.'], PRIVATE],
];

// ---------- effects ----------
const fx = (intro: string, setting: string, good: string[], faqs: QA[] = []): G => img(`${intro} The effect runs on the full-resolution image in your browser.`, setting, good, [...faqs, META]);
const filters = img(
  'Adjust brightness, contrast, saturation, hue, warmth, blur, sharpening and vignette with sliders, on one image or a whole batch at once.',
  'Move the sliders. Each one at its neutral value (0, or 100% for saturation) is skipped.',
  ['Brightening dark photos', 'Making colors pop or muting them', 'Applying the same look to a set of images'],
  [['Do these match CSS filters?', 'Saturation and hue use the same color matrices as CSS saturate() and hue-rotate(). Brightness and contrast are applied as per-channel curves.'], FORMAT, META],
);
const effects: G = [
  'See every effect on your photo at once: grayscale, sepia, invert, duotone, posterize, black and white, emboss, edges, pencil sketch, halftone, pixelate, colorize, vignette, grain, blur, sharpen, gamma, hue shift and solarize. Each has its own page for fine control.',
  ['Drop one photo.', 'Leave Size at Preview (800 px) to compare quickly, or choose Full size for downloads.', 'Download the ones you like, or open the matching effect page to fine-tune it.'],
  ['Finding a look for a photo', 'Comparing effects side by side'],
  [['Why preview at 800 px?', 'Running all 19 effects at full size on a large photo takes several seconds. 800 px is quick; switch to Full size once you have chosen.'], PRIVATE],
];
const ascii: G = [
  'Turn an image into ASCII art: each character stands for the brightness of one patch. Choose the width in characters and the character set, from detailed to block shading.',
  ['Drop an image (simple shapes and high contrast work best).', 'Set the width and the characters, and Invert if the text will be light on a dark background.', 'Copy the text or download it as .txt.'],
  ['Banners for READMEs, terminals and code comments', 'Fun text versions of logos and avatars'],
  [['Why does it look stretched or squashed?', 'Characters are about twice as tall as wide, so rows are halved to keep the proportions. View it in a monospace font with normal line spacing.'],
    ['When do I need Invert?', 'Dense characters mean dark. On a dark terminal, dense characters look bright, so invert to keep the image the right way round.'], PRIVATE],
];
const cvdImg = img(
  'See an image the way people with color vision deficiency see it: protanopia (no red cones), deuteranopia (no green cones), tritanopia (no blue cones) and achromatopsia (no color). Check charts, maps, UI screenshots and signs before you publish them.',
  'Choose one type, or All four to get a copy for each.',
  ['Checking charts and dashboards', 'Testing UI states that rely on red and green', 'Accessibility reviews of designs'],
  [['How accurate is the simulation?', 'It uses the Machado, Oliveira and Fernandes (2009) model at full severity, applied in linear RGB: the same matrices as our Color Blindness Simulator for single colors.'],
    ['What should I fix if things look alike?', 'Don\'t rely on color alone: add labels, patterns, icons or a stronger lightness difference.'], FORMAT],
);

// ---------- edit ----------
const text = img(
  'Write text on an image in bold, outlined letters, meme style, at the top, centre or bottom. Long lines wrap to fit, and your own line breaks are kept.',
  'Type the text, then choose the position, size (as % of the image width), fill and outline colors, and the font.',
  ['Memes and reaction images', 'Titles on thumbnails and covers', 'Labels on screenshots'],
  [['Which fonts can I use?', 'System fonts that render in every browser: a bold sans, sans, serif, mono and a handwriting style. The exact look depends on your operating system.'], META],
);
const captionG = img(
  'Add a caption in a solid bar above or below an image, so the text never covers the picture. The bar grows to fit as many lines as you write.',
  'Type the caption, choose Above or Below, and set the size and colors.',
  ['Captions for social posts and slides', 'Labelling screenshots in docs', 'Before/after notes'],
  [['How long can the caption be?', 'Any length; it wraps to 90% of the image width and the bar gets taller.'], META],
);
const watermark = img(
  'Stamp a text watermark (your name, © or a URL) on images, in a corner, in the centre, or tiled diagonally across the whole picture. Set the size, color and opacity.',
  'Type the text and choose the position, size, opacity and color.',
  ['Protecting photos you post online', 'Marking drafts and proofs', 'Branding product images'],
  [['Which position protects best?', 'Tiled covers the whole image and is the hardest to crop or paint out. A corner mark is the least intrusive but easy to crop off.'],
    ['Can I use a logo?', 'This tool adds text. For a logo, use Image Combiner or a photo editor.'], META],
);
const redact = img(
  'Hide private details (faces, names, emails, card numbers, license plates) by pixelating, blurring or covering an area, or the whole image. Do it here, before the image leaves your device.',
  'Choose the style and strength, then the area: the whole image, or a region given as left, top, width and height in % of the image.',
  ['Screenshots for bug reports and support tickets', 'Hiding faces and plates in photos', 'Sharing documents with numbers covered'],
  [['Which style is safest?', 'Solid box. Pixelation and blur at low strength can sometimes be partly reversed for text. Use a high strength, or a box, for anything sensitive.'],
    ['How do I find the region?', 'Think in percentages: "10, 10, 40, 20" starts 10% from the left and top and covers 40% of the width and 20% of the height. Check the result and adjust.'], META],
);
const border = img(
  'Add a solid border around images, with optional rounded corners. The image is placed inside the border and its corners follow the curve.',
  'Set the border width, color and corner radius.',
  ['Framing photos for posts', 'Polaroid-style white borders', 'Giving screenshots some breathing room'],
  [['Why is the result a PNG with rounded corners?', 'The area outside the rounded corners is transparent, which needs PNG. Without rounding, the original format is kept.'], META],
);
const roundedG = img(
  'Round the corners of an image with a transparent background, by a pixel radius or a percentage of the shorter side (50% makes a circle or pill).',
  'Set the radius and choose px or %.',
  ['App-style icons and avatars', 'Softer screenshots for slides and docs'],
  [['Why is the result a PNG?', 'The cut-off corners are transparent, which JPEG can\'t store.']],
);
const bg = (intro: string, step: string, good: string[], faqs: QA[]): G => img(intro, step, good, [...faqs, ['Why is the result a PNG?', 'Only PNG keeps the transparent areas. Tick Trim empty edges to crop away the transparent border.']]);
const removeBg = bg(
  'Remove a flat background (white, black or any single color) and make it transparent. The color is taken from the image corners automatically, or you can pick it. Works best on logos, icons, product shots on a plain backdrop and scanned graphics.',
  'Leave Auto (corners) or pick the color, then raise Tolerance until the background disappears and use Edge softness for smooth edges.',
  ['Logos and icons for different backgrounds', 'Product photos on a plain backdrop', 'Stickers and cutouts'],
  [['Why did parts of my subject disappear?', 'Every pixel close to the background color becomes transparent, inside the subject too. Lower the tolerance. It is a color key, not an AI cutout, so it suits plain backgrounds.']],
);
const removeWhite = bg(
  'Turn the white background of a logo, signature, scan or product image transparent. Tolerance handles off-white paper; edge softness keeps anti-aliased edges smooth.',
  'Raise Tolerance for gray-ish paper, and Edge softness for smoother edges.',
  ['Logos saved on white', 'Product images for colored pages', 'Clip art and line drawings'],
  [['Why are white areas inside my logo gone too?', 'All near-white pixels become transparent, inside the shape too. Lower the tolerance, or fill those areas with a slightly off-white first.']],
);
const green = bg(
  'Remove a green-screen background and keep the subject on transparency. Pixels are keyed on how much greener than red and blue they are, and green spill on the edges is pulled out.',
  'Adjust Tolerance until the green is gone without eating into the subject; keep Remove green spill on.',
  ['Green-screen photos and video stills', 'Product shots on a chroma backdrop', 'Thumbnails and composites'],
  [['What is green spill?', 'Green light bouncing off the screen onto hair and edges. The despill step lowers the green channel there, so edges don\'t look green on a new background.']],
);
const signature = bg(
  'Lift a handwritten signature off a photo or scan of paper onto a transparent background, ready to place on documents. Optionally recolor the ink to black or dark blue.',
  'Sign on white paper and take a sharp, evenly lit photo. Adjust Threshold until the paper is gone and the strokes are solid.',
  ['Signing PDFs and contracts', 'Email signatures', 'Digitizing a hand-drawn logo'],
  [['How do I get a clean result?', 'Use a dark pen on white paper, in daylight, without shadows. Raise the threshold if strokes look thin; lower it if the paper shows.'],
    ['Is it safe to make an image of my signature?', 'It never leaves your device here, but keep the PNG private: anyone with it can paste your signature.']],
);
const mock = (intro: string, step: string, good: string[], faqs: QA[]): G => img(intro, step, good, [...faqs, ['What format is the result?', 'PNG, so the Transparent background option stays transparent and text stays sharp.']]);
const studio = mock(
  'Make screenshots presentation-ready: put them on a gradient background with padding, rounded corners and a soft shadow, optionally inside a macOS-style window frame.',
  'Pick a background, then set the padding, corner radius, shadow and window frame.',
  ['Tweets, posts and launch announcements', 'Slides and docs', 'Product pages and changelogs'],
  [['Can I use my own background color?', 'Choose one of the preset gradients, or Transparent to place it on your own background later.']],
);
const browserG = mock(
  'Frame a screenshot in a clean browser window with traffic lights and an address bar showing your URL, on a background with padding and a shadow.',
  'Choose light or dark, type the address to show, and pick a background and padding.',
  ['Website portfolios and case studies', 'Landing pages and pitch decks', 'Docs and tutorials'],
  [['Which browser does it look like?', 'A neutral, generic window, not a specific browser, so it fits any context.']],
);
const phoneG = mock(
  'Place an app or website screenshot inside a modern phone frame with a camera island, on a gradient background. Choose the frame color and whether to fill the screen or fit the whole image.',
  'Choose the frame color, background, padding and screen fit.',
  ['App store and landing page visuals', 'Mobile design presentations', 'Social posts about your app'],
  [['What screenshot size works best?', 'A full phone screenshot (about 9:19.5). Other shapes are cropped from the top with Fill, or shown whole with black bars with Fit.'],
    ['Is it a real device model?', 'No. It is a generic phone drawn in code, so it carries no brand marks.']],
);
const laptopG = mock(
  'Put a screenshot on a laptop screen with a bezel and base, on a gradient background. The screenshot fills the 16:10 screen and is cropped from the top if needed.',
  'Choose the laptop color, background and padding.',
  ['Website and SaaS marketing images', 'Portfolios and case studies', 'Pitch decks'],
  [['What screenshot size works best?', '16:10, such as 1440 × 900 or 2880 × 1800. Wider or taller screenshots are cropped to fit, keeping the top.']],
);

// ---------- icons and info ----------
const favicon: G = [
  'Make a complete favicon set from one image: favicon.ico (16, 32 and 48 px), 16 and 32 px PNGs, a 180 px Apple touch icon, 192 and 512 px Android icons and a site.webmanifest, plus the HTML to paste into your <head>.',
  ['Drop a square logo, ideally PNG or SVG at 512 px or more.', 'Set padding, background, transparency and corner rounding.', 'Press Download all, unzip into your site\'s root folder, and paste the HTML.'],
  ['New websites and side projects', 'Replacing a blurry old favicon', 'PWAs that need manifest icons'],
  [['Why is the Apple touch icon not transparent?', 'iOS fills transparent areas with black, so the 180 px icon is always drawn on your background color (white if transparent is ticked). iOS adds its own rounded corners.'],
    ['Do I need all these files?', 'favicon.ico alone works almost everywhere. The PNGs and touch icon give sharper results on high-DPI screens, phones and when saved to a home screen.'],
    ['Should I fill in the manifest name?', 'Yes. name and short_name are left empty for you to add your app\'s name.'], PRIVATE],
];
const appIcon: G = [
  'Generate every app icon size for iOS (20 to 1024 px) and Android (mipmap-mdpi to xxxhdpi, plus the 512 px Play Store icon) from one image, in the folder layout the platforms expect.',
  ['Drop a square image, 1024 px or larger.', 'Choose the platforms, the background color and padding.', 'Press Download all; the ZIP keeps the ios/ and android/ folders.'],
  ['Mobile apps built with Xcode, Android Studio, Flutter or React Native', 'Quick icons for prototypes'],
  [['Why do the icons have a background?', 'App Store icons must not have transparency, so every icon is drawn on your background color.'],
    ['Do I still need all the iOS sizes?', 'Xcode 14 and later can generate them from the single 1024 px icon. The other sizes are for older projects and tools that want each file.'], PRIVATE],
];
const textFav: G = [
  'Make a favicon from a letter, initials or an emoji, on a square, rounded or circular background. No image needed. The result is a tiny SVG, and you can download a 512 px PNG too.',
  ['Type up to 3 characters or an emoji.', 'Pick the background and text colors, shape and font, and check the previews at 16 to 180 px.', 'Download the SVG (or PNG), or turn the PNG into favicon.ico with Image to ICO.'],
  ['Side projects and docs sites', 'Internal tools and dashboards', 'Placeholder icons'],
  [['Can I use the SVG directly as a favicon?', 'Yes: <link rel="icon" href="/favicon.svg" type="image/svg+xml"> works in all current browsers. Add a favicon.ico for older ones.'],
    ['Why does my emoji look different on another computer?', 'An SVG uses the viewer\'s emoji font. Export the PNG to fix the look.']],
];
const placeholderG: G = [
  'Make placeholder images of any size and color, labelled with their dimensions or your own text, for mockups, wireframes and tests. Download as a crisp SVG or as a PNG at its exact size.',
  ['Enter the width and height.', 'Choose the colors and, optionally, the text.', 'Download the SVG or the PNG.'],
  ['Wireframes and layout tests', 'Seeding a CMS or test data', 'Reserving space before the final images arrive'],
  [['How big can it be?', 'Up to 8000 × 8000 px.'], ['Is the PNG the exact size?', 'Yes. The PNG is rendered at the width and height you set.']],
];
const sprite: G = [
  'Pack many small images (icons, frames) into one sprite sheet PNG and get the CSS classes with each one\'s background-position, width and height. One request instead of dozens.',
  ['Drop the icons; their file names become the class names.', 'Set the columns (0 for a square-ish grid) and padding.', 'Download sprite.png and sprite.css.'],
  ['Icon sets for older sites and emails', 'Game sprites and animation frames', 'Reducing image requests'],
  [['How do I use it?', 'Add class="sprite sprite-name" to an element. The CSS sets the sheet as its background and shifts it to that icon.'],
    ['Why is there padding?', 'A gap of a couple of pixels stops neighbouring icons bleeding in when the page is zoomed or scaled.'], PRIVATE],
];
const paletteG: G = [
  'Find the main colors of an image: 2 to 16 dominant colors with their hex and RGB values and how much of the image each covers, plus CSS variables and a swatch image.',
  ['Drop an image.', 'Choose how many colors to extract.', 'Copy the hex codes or CSS, or download the swatches.'],
  ['Building a palette from a photo or brand image', 'Matching a page design to a hero image', 'Finding the background color of a screenshot'],
  [['How are the colors chosen?', 'By k-means clustering on a sample of up to about 20,000 pixels, with a fixed seed so the same image always gives the same palette. Transparent pixels are ignored.'],
    ['Why isn\'t a small accent color listed?', 'Clusters follow how much area a color covers. Ask for more colors to catch small accents.'], PRIVATE],
];
const exifG: G = [
  'See all the metadata hidden in a photo: dimensions, camera and lens, exposure, date taken, GPS location (with a map link), software, color profile, XMP and IPTC tags. Check what a photo reveals before you share it.',
  ['Drop one or more photos.', 'Read the sections: IFD0, EXIF, GPS, XMP, IPTC, ICC and more.', 'If a GPS line appears, consider EXIF Remover before sharing.'],
  ['Privacy checks before posting photos', 'Finding when and where a photo was taken', 'Checking camera settings and image dimensions'],
  [['Which formats have metadata?', 'JPEG and HEIC photos from cameras and phones carry the most. PNG and WebP can hold some. Screenshots and images saved by most web apps usually have none.'],
    ['Why is there no GPS?', 'Location is only stored if it was on in the camera app, and many sites strip it on upload.'],
    ['Does the map link send my location anywhere?', 'Only if you click it: it opens OpenStreetMap at those coordinates.'], PRIVATE],
];
const stripG: G = [
  'Remove EXIF, GPS location, XMP, IPTC and comments from photos before you share them. JPEG and PNG are cleaned without re-encoding, so the pixels are untouched. Other formats are re-encoded, which drops all metadata.',
  ['Drop the photos.', 'Read each result\'s note to see what was removed.', SAVE],
  ['Sharing photos without your home location', 'Publishing images without camera serial numbers', 'Cleaning files before handing them over'],
  [['Does it lower quality?', 'Not for JPEG and PNG: only metadata blocks are cut out. The exception is a JPEG that relies on its rotation tag; it is re-encoded at 95% so it stays upright.'],
    ['Is the color profile removed?', 'No. The ICC color profile and Adobe color block stay, because removing them can shift the colors.'], PRIVATE],
];
const qr: G = [
  'Read QR codes from screenshots and photos. It uses your browser\'s built-in barcode reader where there is one (which also reads other barcodes), and a JavaScript QR decoder otherwise. Several images can be scanned at once.',
  ['Drop a screenshot or photo that contains a QR code.', 'Read the decoded text under the file name.', 'Copy the result; check links before opening them.'],
  ['Reading a QR code on your screen', 'Getting Wi-Fi details or links out of a QR image', 'Checking a QR code before printing it'],
  [['Why wasn\'t my code found?', 'Crop closer to the code, avoid blur and glare, and make sure the whole code including its white border is in the picture.'],
    ['Can it use my camera?', 'This tool reads image files. On a phone, the file picker usually offers to take a photo.'],
    ['Is it safe to open the link?', 'Look at the decoded URL first: QR codes are a common way to hide phishing links.'], PRIVATE],
];

// ---------- files ----------
const hexG: G = [
  'View the raw bytes of any file as a classic hex dump: offset, 16 bytes in hex, and their printable ASCII. Jump to any offset in decimal or 0x hex and read 4 KB to 256 KB at a time.',
  ['Drop any file.', 'Set the start offset and how much to show.', 'Copy the dump, or raise the offset to keep reading.'],
  ['Checking file signatures and headers', 'Debugging binary formats and protocols', 'Finding hidden text in files'],
  [['Can I open large files?', 'Yes. Only the slice you are viewing is read, so even multi-gigabyte files open instantly.'], PRIVATE_FILE],
];
const hashG: G = [
  'Calculate MD5, SHA-1, SHA-256, SHA-384, SHA-512 and CRC32 checksums of any file, and check a download against the checksum its publisher lists. Paste the expected value and it tells you which hash matches.',
  ['Drop one or more files.', 'Optionally paste the checksum from the download page.', 'Look for ✓ Matches, or copy the hashes.'],
  ['Verifying downloads and ISO images', 'Checking two copies of a file are identical', 'Recording file fingerprints'],
  [['Which hash should I use?', 'SHA-256 for verifying downloads. MD5 and SHA-1 are broken for security (collisions can be forged) but still fine for spotting accidental corruption.'],
    ['Is there a size limit?', 'Each file is read into memory, so very large files (several GB) may fail on devices with little RAM.'], PRIVATE_FILE],
];
const inspectorG: G = [
  'Find out what a file really is from its first bytes (its magic number), whatever its name says. It also shows the size, dates, entropy, text encoding and line endings, and SHA-256.',
  ['Drop one or more files.', 'Compare Detected with the extension; a ⚠ marks a mismatch.', 'Copy the report.'],
  ['Files with no or the wrong extension', 'Checking an upload is really what it claims to be', 'Spotting compressed or encrypted data'],
  [['What is entropy?', 'How random the bytes look, from 0 to 8 bits per byte. Above about 7.5 usually means compressed or encrypted data; plain text is usually under 5.'],
    ['Why does a .docx show as ZIP?', 'DOCX, XLSX, PPTX, JAR, APK and EPUB are ZIP archives inside, so that is correct, and no mismatch is flagged.'], PRIVATE_FILE],
];
const encryptG = (lead: string): G => [
  `${lead} Files are encrypted with AES-256-GCM, using a key derived from your password with PBKDF2-SHA-256 (600,000 rounds). Encrypted files get a .dstenc extension and can only be opened with the same password.`,
  ['Choose Encrypt or Decrypt and drop the files.', 'Type the password (at least 8 characters to encrypt; a long passphrase is best).', 'Press Run, then download the results.'],
  ['Sending private documents over email or chat', 'Storing sensitive files in cloud drives', 'Backups you want to lock'],
  [['What if I forget the password?', 'The files can\'t be recovered. There is no backdoor and nothing is stored on a server.'],
    ['Why does it take a second or two?', 'Deriving the key from the password is deliberately slow (600,000 rounds) to make guessing passwords expensive.'],
    ['Can someone tell if a file was changed?', 'Yes. AES-GCM detects any change; a tampered file fails to decrypt with the same error as a wrong password.'], PRIVATE_FILE],
];
const unzipG: G = [
  'Open a .zip, .tar, .tar.gz (.tgz) or .gz file in your browser, see everything inside with sizes, and save single files or all of them. No software to install.',
  ['Drop a .zip, .tar, .tar.gz or .gz file.', 'Read the listing: size, space saved (for ZIPs), path.', 'Download the files you need.'],
  ['Opening ZIPs and tarballs on a locked-down computer', 'Grabbing one file from a big archive', 'Checking what\'s inside before extracting'],
  [['Which archives work?', 'Standard ZIP files with stored or deflated entries, TAR files, gzip-compressed TARs (.tar.gz, .tgz) and single .gz files. Password-protected ZIPs, bzip2 (.bz2), RAR and 7z aren\'t supported, and say so when dropped.'],
    ['Is there a size limit?', 'Archives that expand to more than 1 GB or 10,000 files are refused, which also protects your tab from zip bombs.'], PRIVATE_FILE],
];
const docTextG: G = [
  'Pull the text out of a Word (.docx), PowerPoint (.pptx), OpenDocument (.odt, .odp), EPUB or RTF file, in reading order, and save it as a .txt. Slides are numbered; EPUB chapters follow the book\'s own order.',
  ['Drop a document.', 'Read the text and the word count.', 'Copy it, or download it as a .txt file.'],
  ['Reading a Word file without Word', 'Feeding a document to a word counter, diff or translator', 'Getting the speaker text out of a slide deck'],
  [['Is the formatting kept?', 'No. Paragraphs, line breaks and tabs are kept; fonts, images, tables\' borders and comments are not. For a full copy, open the file in a word processor.'],
    ['What about old .doc and .ppt files?', 'Those are an older binary format. The tool says so; save the file as .docx or .pptx first.'],
    ['Why is no text found?', 'The document holds only pictures, such as scanned pages. Run those through Image to Text (OCR) instead.'], PRIVATE_FILE],
];
const zipG: G = [
  'Pack files, or a whole folder with its structure, into a .zip. Choose the compression level. Files that are already compressed (JPEG, PNG, MP4, PDF, ZIP…) are stored as they are, which is faster and doesn\'t make them bigger.',
  ['Drop files, or press Choose a folder (dropping a folder works too).', 'Name the archive and pick the compression.', 'Download the .zip.'],
  ['Sending many files as one attachment', 'Archiving a project folder', 'Bundling assets for a handoff'],
  [['Are folders kept?', 'Yes. Files from a chosen or dropped folder keep their paths inside the ZIP.'],
    ['Which compression should I pick?', 'Normal is the right balance. Maximum saves a little more on text and code, more slowly. Store is instant and only bundles.'], PRIVATE_FILE],
];
const sizesG: G = [
  'See what takes up space in a folder: total size and file count, sizes by subfolder and by file type, and the 20 largest files. Download a CSV of every file for a spreadsheet.',
  ['Press Choose a folder, or drop a folder.', 'Read the report.', 'Download file-sizes.csv for the full list.'],
  ['Cleaning up a full drive or project', 'Finding heavy assets in a repo or build', 'Auditing a shared folder'],
  [['Are my files read?', 'No. Only names, sizes and dates are used, so even huge folders are fast. Nothing is uploaded.'],
    ['Why does the browser ask to "upload" the folder?', 'That is the browser\'s standard wording for giving a page access to a folder. The files stay on your device.']],
];
const renameG: G = [
  'Rename many files at once with a pattern: keep or replace the name, add a counter with leading zeros, the file date or the extension, find and replace text, and change the case. You see every old → new name before downloading.',
  ['Drop the files and put them in order with ↑.', 'Write a pattern with {name}, {n}, {date} and {ext}, and set the counter start and digits.', 'Press Download all to get the renamed files in a ZIP.'],
  ['Numbering photos from a shoot', 'Cleaning messy download names', 'Consistent names for assets (kebab-case, snake_case)'],
  [['Can it rename files on my disk directly?', 'No. Browsers can\'t rename your files in place, so you download renamed copies (as a ZIP).'],
    ['What if two files get the same name?', 'A -2, -3… suffix is added so nothing is overwritten.'],
    ['What does {date} use?', 'The file\'s last-modified date, as YYYY-MM-DD.'], PRIVATE_FILE],
];
const dupesG: G = [
  'Find files with identical content, whatever their names, in a folder or a pile of files. Files are grouped by SHA-256, and you see how much space removing the extra copies would free.',
  ['Choose or drop a folder, or drop many files.', 'Read the sets of identical files, largest savings first.', 'Delete the extra copies yourself; nothing is changed on disk.'],
  ['Cleaning up photo libraries and downloads', 'Finding duplicate assets in a project', 'Freeing disk space'],
  [['How does it avoid reading everything?', 'Only files of the same size can be identical, so only those are hashed. Most files are never read.'],
    ['Does it find similar photos?', 'No, only byte-for-byte identical files. A resized or re-saved photo counts as different.'], PRIVATE_FILE],
];
const fileCmp: G = [
  'Check whether two files are identical and, if not, where they first differ: offset, number of differing bytes, and a hex view of both around the difference. For text files it also shows the first different line.',
  ['Drop two files.', 'Read the verdict and the details.', 'For a full text diff, use the Diff Checker.'],
  ['Verifying a copy or a backup', 'Debugging build outputs', 'Checking whether a re-download changed'],
  [['How is "identical" decided?', 'By comparing SHA-256 hashes; if they match, the files are the same byte for byte.'], PRIVATE_FILE],
];

export const MEDIA: Record<string, G> = {
  'image-compress': compress, 'image-optimizer': compress,
  'image-convert': convertAny,
  'jpg-to-png': convert('JPEG photos', 'PNG', 'PNG is lossless, so the image won\'t lose more quality, though the file is usually larger than the JPEG.'),
  'png-to-jpg': convert('PNG images', 'JPEG', 'JPEG makes photos and screenshots much smaller and opens everywhere. Transparent areas are filled with a color you choose.'),
  'jpg-to-webp': convert('JPEG photos', 'WebP', 'WebP is usually 25–35% smaller than JPEG at the same visual quality and is supported by every current browser.'),
  'png-to-webp': convert('PNG images', 'WebP', 'WebP keeps transparency and is usually far smaller than PNG.'),
  'webp-to-jpg': convert('WebP images', 'JPEG', 'JPEG opens in every app, including older ones that can\'t read WebP.'),
  'webp-to-png': convert('WebP images', 'PNG', 'PNG is lossless and opens in every image editor.'),
  'avif-to-jpg': convert('AVIF images', 'JPEG', 'JPEG works everywhere, including apps that can\'t open AVIF.', [AVIF]),
  'avif-to-png': convert('AVIF images', 'PNG', 'PNG is lossless and widely supported, and keeps AVIF transparency.', [AVIF]),
  'bmp-to-png': convert('BMP bitmaps', 'PNG', 'PNG is lossless like BMP but compressed, so files are usually many times smaller.'),
  'gif-to-png': convert('GIF images', 'PNG', 'The first frame of an animated GIF is converted; use GIF Frame Extractor for every frame.'),
  'image-resize': resize,
  'image-crop': crop, 'circle-crop': crop,
  'image-rotate': rotate, 'image-flip': rotate,
  'batch-images': batch, 'batch-resize': batch, 'batch-convert': batch, 'batch-compress': batch, 'batch-rotate': batch, 'batch-crop': batch, 'image-transform': batch,
  'photo-editor': editor,
  'image-split': split,
  'image-combine': combine('Make collages, comparisons and long screenshots.'),
  'screenshot-stitch-vertical': combine('Stack screenshots into one tall image, for a long page or chat.'),
  'screenshot-stitch-horizontal': combine('Put images next to each other, for comparisons and before/after shots.'),
  'contact-sheet': contact,
  'image-compare': compare,
  'image-viewer': viewer,
  'image-to-base64': base64,
  'image-to-ico': ico,
  'gif-maker': gifMaker,
  'gif-frames': gifFrames,
  'image-filters': filters,
  'image-effects': effects,
  'grayscale-image': fx('Turn color photos black and white, or partly desaturate them with the Amount slider. Uses the same weights as CSS grayscale(): green counts most, blue least, matching how we see brightness.', 'Set Amount: 100% is fully gray.', ['Classic black-and-white photos', 'Quieter background images', 'Printing on a black-and-white printer']),
  'sepia-filter': fx('Give photos the warm brown tone of old prints. Amount blends between the original and full sepia.', 'Set Amount.', ['Vintage looks', 'Warm, nostalgic social posts']),
  'invert-image': fx('Invert every color to make a negative: black becomes white and every color turns into its opposite.', 'There are no options; the result is ready right away.', ['Scanned film negatives', 'Dark versions of diagrams and line art', 'Creative effects'], [['Can I scan film negatives with this?', 'It gives a rough positive. Color negatives also have an orange mask, so adjust the colors afterwards with Image Filters.']]),
  'duotone-generator': fx('Map a photo\'s shadows to one color and its highlights to another, the bold two-tone style of posters and album covers.', 'Choose the shadow and highlight colors.', ['Posters and hero images', 'On-brand images in two colors', 'Making mixed photos look like a set']),
  'posterize-image': fx('Reduce each color channel to a few levels for a flat, screen-printed poster look.', 'Set the levels per channel: 2 gives 8 colors in total, 4 gives 64.', ['Pop-art posters', 'Stylized illustrations', 'Simplifying images for vector tracing']),
  'threshold-image': fx('Turn an image into pure black and white, with no grays: every pixel brighter than the threshold becomes white, the rest black.', 'Move the threshold until text or lines look clean.', ['Cleaning up scans of text and drawings', 'Stencils and 1-bit art', 'Preparing images for laser engraving']),
  'emboss-image': fx('Make a photo look stamped into metal or paper: edges become light and dark relief on gray.', 'Set the strength.', ['Textures and backgrounds', 'Artistic effects']),
  'edge-detection': fx('Outline the shapes in a photo with Sobel edge detection, as white lines on black or black lines on white.', 'Choose the style.', ['Coloring-page style outlines', 'Computer vision demos', 'Tracing references']),
  'photo-to-sketch': fx('Turn a photo into a pencil drawing using the classic color-dodge technique: the image is blended with a blurred negative of itself, leaving the lines.', 'Set Softness: higher gives broader, softer strokes.', ['Sketch-style portraits', 'Coloring pages', 'Artistic profile pictures'], [['Which photos work best?', 'Well-lit photos with clear edges. Very dark or flat photos give faint sketches; brighten them first with Image Filters.']]),
  'halftone-generator': fx('Recreate the printed-dot look of comics and newspapers: each cell becomes one dot whose size follows the darkness there.', 'Set the dot spacing and choose black dots or the original colors.', ['Comic and pop-art graphics', 'Retro print effects', 'Posters']),
  'pixel-art-maker': fx('Pixelate an image into big blocks, and optionally reduce the colors, for a retro 8-bit look.', 'Set the block size and the color levels.', ['Retro game art', 'Pixel-art avatars', 'Hiding detail']),
  'colorize-image': fx('Tint a photo with a single color: shadows go dark, midtones take your color, highlights stay light. Amount blends with the original.', 'Pick the color and amount.', ['On-brand image sets', 'Moody color grades']),
  'vignette-effect': fx('Darken the edges and corners of a photo to draw attention to the centre, with a smooth fall-off.', 'Set the strength.', ['Portraits', 'Moody or vintage photos']),
  'film-grain': fx('Add monochrome grain like analog film. The same random offset is applied to all three channels, so it adds texture without colored speckles, and the same image always gets the same grain.', 'Set the amount.', ['Analog film looks', 'Reducing banding in skies and gradients']),
  'blur-image': fx('Blur an image smoothly. Three box blurs approximate a Gaussian blur, done with premultiplied alpha so transparent edges don\'t get dark halos.', 'Set the radius in pixels.', ['Background images behind text', 'Soft-focus effects'], [['Can I blur just one part?', 'Use Blur & Redact to blur a region.']]),
  'sharpen-image': fx('Sharpen soft photos with an unsharp mask: each pixel is pushed away from the blurred average of its neighbours, which crisps up edges.', 'Set the amount and radius; start low to avoid halos.', ['Slightly soft photos', 'Restoring crispness after resizing'], [['Why do I see bright halos?', 'The amount is too high for the image. Lower it, or use a radius of 1.']]),
  'gamma-correction': fx('Adjust gamma to brighten or darken the midtones without clipping the blacks and whites. Above 1 brightens, below 1 darkens.', 'Set the gamma value.', ['Underexposed photos', 'Matching images from different sources']),
  'hue-shift': fx('Rotate every color around the color wheel by a number of degrees: 180° swaps colors for their opposites, while grays stay gray.', 'Set the degrees.', ['Color variants of a product or graphic', 'Creative recoloring']),
  'solarize-image': fx('Solarize a photo: every tone brighter than the threshold is inverted, imitating the darkroom effect of exposing a print to light.', 'Set the threshold.', ['Surreal and retro effects', 'Album and poster art']),
  'image-to-ascii': ascii,
  'image-color-blindness': cvdImg,
  'add-text-to-image': text,
  'add-caption': captionG,
  'image-watermark': watermark,
  'image-redact': redact, 'image-pixelate': redact,
  'image-border': border,
  'rounded-corners': roundedG,
  'remove-background': removeBg,
  'remove-white-background': removeWhite,
  'green-screen-remover': green,
  'signature-extractor': signature,
  'screenshot-studio': studio,
  'browser-mockup': browserG,
  'phone-mockup': phoneG,
  'laptop-mockup': laptopG,
  'favicon-generator': favicon,
  'app-icon-generator': appIcon,
  'text-favicon': textFav,
  'placeholder-image': placeholderG,
  'sprite-sheet-generator': sprite,
  'color-extractor': paletteG, 'image-palette': paletteG,
  'exif-viewer': exifG, 'image-metadata': exifG, 'image-dimensions': exifG,
  'exif-remover': stripG, 'remove-metadata': stripG,
  'qr-scanner': qr,
  'hex-viewer': hexG,
  'file-hash': hashG,
  'file-inspector': inspectorG, 'file-type-detector': inspectorG,
  'encrypt-file': encryptG('Encrypt any file with a password, in your browser.'),
  'decrypt-file': encryptG('Decrypt files that were locked with Encrypt File, using the same password.'),
  'zip-tool': unzipG, 'zip-browser': unzipG,
  'document-to-text': docTextG,
  'zip-create': zipG,
  'file-size-analyzer': sizesG, 'folder-inspector': sizesG,
  'batch-rename': renameG,
  'duplicate-files': dupesG,
  'file-compare': fileCmp,
};
