/** Guides for the PDF module (src/lib/tools/pdf.ts). Each claim matches the tool's code. */
import type { G } from './index.ts';

type QA = [string, string];
const PRIVATE: QA = ['Is my PDF uploaded?', 'No. The PDF is opened, changed and saved by JavaScript in this tab (pdf-lib and pdf.js). Nothing is sent to a server, and closing the tab discards everything.'];
const MANY: QA = ['Can I do several PDFs at once?', 'Yes. Add as many as you like: each gives its own result, and Download all saves them in one ZIP.'];
const LOCKED: QA = ['What about password-protected PDFs?', 'A PDF that needs a password to open must be unlocked first with Unlock PDF. A PDF that only restricts printing or copying opens normally here, and the result no longer carries those restrictions.'];
const RANGES: QA = ['How do I write pages?', 'Commas and dashes: 1-3, 5, 8-end. You can also write all, odd, even or last, and a backwards range such as 5-1 lists those pages in reverse.'];
const KEPT: QA = ['What is kept from the original?', 'The pages themselves, with their text, images, links and comments, plus the title and author. Bookmarks and the list of form fields are not carried over, so fill in and flatten forms first if you need them.'];
const FONTS: QA = ['Which characters can it print?', 'Text is set in the standard PDF fonts (Helvetica, Times, Courier), which cover English and Western European letters, curly quotes and dashes. Other characters, such as Greek, Cyrillic, Chinese or emoji, print as "?".'];
const DROP = 'Drop one or more PDFs on the left, or click to choose them.';
const SAVE = 'Download the result, or Download all for a ZIP when there are several.';
const pdf = (intro: string, step: string | string[], good: string[], faqs: QA[], extra: QA[] = [MANY, PRIVATE]): G =>
  [intro, [DROP, ...(Array.isArray(step) ? step : [step]), SAVE], good, [...faqs, ...extra]];
const read = (intro: string, step: string, good: string[], faqs: QA[]): G =>
  [intro, [DROP, step, 'Copy the report with the copy button.'], good, [...faqs, ['Can I check several PDFs?', 'Yes. Add as many as you like: the report covers each file in turn.'], PRIVATE]];

// ---------- convert ----------
const toImages = (fmt: string, why: string): G => pdf(
  `Render PDF pages as ${fmt} images at 72 to 600 DPI: every page, or only the ones you list. ${why} Pages are drawn by pdf.js, the engine behind Firefox's PDF viewer.`,
  'Pick the format, the resolution and the pages. For JPEG and WebP, set the quality.',
  ['Slides and handouts as images', 'Thumbnails and previews of documents', 'Pasting a page into a chat, doc or design'],
  [['Which resolution should I use?', '150 DPI is sharp on screens and keeps files small. Use 300 DPI for printing or zooming in, and 600 DPI only for fine detail such as small print in drawings.'],
    ['Is there a size limit?', 'Each page image is capped at about 40 megapixels. Only very large pages at 600 DPI hit this; they are scaled down to fit.'],
    ['What if my browser can\'t write WebP?', 'The page is saved as PNG instead, and the result says so.'], RANGES, LOCKED],
);

const GUIDES: Record<string, G> = {
  'images-to-pdf': [
    'Combine photos, scans and screenshots into one PDF, one image per page, in the order shown. JPEG and PNG files are embedded as they are, without re-compression, so the PDF keeps their full quality.',
    ['Drop the images on the left, or click to choose them.', 'Put them in order with ↑. Choose a page size (Fit each image makes every page the size of its image), the orientation and a margin.', 'Download the PDF.'],
    ['Turning phone photos of receipts into one PDF', 'Sending scanned pages as a single file', 'Making a PDF portfolio of images'],
    [['Are my images re-compressed?', 'JPEG and PNG files go in byte for byte. Other formats (WebP, GIF, AVIF) and phone photos with a rotation flag are decoded by your browser and saved once as PNG or high-quality JPEG.'],
      ['Will sideways phone photos be upright?', 'Yes. Photos whose EXIF data says to rotate them are turned the right way before they go into the PDF.'],
      ['How big is each page with Fit each image?', 'The image at 96 pixels per inch: a 1200 × 800 px image makes a 12.5 × 8.3 inch page. Pick A4 or Letter for pages that print well.'],
      ['Is anything uploaded?', 'No. The images are read and the PDF is built in this tab.']],
  ],
  'pdf-to-images': toImages('PNG, JPEG or WebP', 'PNG is sharpest for text; JPEG and WebP are smaller for pages with photos.'),
  'pdf-to-jpg': toImages('JPEG', 'JPEG keeps files small, which suits pages with photos.'),
  'pdf-to-png': toImages('PNG', 'PNG is lossless, so text and lines stay crisp.'),
  'pdf-to-webp': toImages('WebP', 'WebP is the smallest of the three at the same quality.'),
  'pdf-screenshot': pdf(
    'Take a sharp, high-resolution image of one PDF page: page 1 at 300 DPI by default, ready to paste into a slide, a ticket or a chat. Change the page, the format or the resolution as you like.',
    'Enter the page number (or several), and pick PNG, JPEG or WebP.',
    ['A crisp image of a chart or table for a slide', 'Sharing one page without sending the whole PDF', 'Previews for a document library'],
    [['Can I capture only part of a page?', 'This tool captures whole pages. Crop the image afterwards with Image Cropper, or trim the page first with Crop PDF.'], RANGES, LOCKED],
  ),
  'pdf-to-text': pdf(
    'Pull the text out of a PDF as plain text, page by page, with an optional marker where each page starts. Copy it straight from the result, or download a .txt file.',
    'Choose which pages, and whether to mark where each page starts.',
    ['Quoting from a report', 'Feeding a PDF to a script or a search index', 'Getting text out of a PDF that won\'t let you select it'],
    [['Why is there no text?', 'The PDF is probably a scan: it holds pictures of pages, not text. Reading text from images needs OCR, which this tool does not do.'],
      ['Why is the order odd in places?', 'Text comes out in the order it is stored in the PDF. That is usually reading order, but columns, sidebars and tables can come out interleaved.'], RANGES, LOCKED],
  ),
  'pdf-to-html': pdf(
    'Turn a PDF\'s text into a clean, readable web page. Each page becomes a section, text much larger than the body becomes a heading, and lines that belong together are joined into paragraphs.',
    'Choose which pages to convert.',
    ['Publishing a PDF\'s content as a web page', 'Copying a document into a CMS', 'Reading a PDF comfortably on a phone'],
    [['Does it keep the layout and images?', 'No. It rebuilds the text as simple HTML, which is easy to edit and reflows on any screen. For an exact visual copy, use PDF to Images.'],
      ['How are headings found?', 'Lines set at 1.7 times the body size or more become H1, and at 1.25 times or more become H2. Body size is the most common text size in the file.'],
      ['Why is there no text?', 'Scanned PDFs hold pictures of pages, not text, so there is nothing to convert without OCR.'], LOCKED],
  ),
  'pdf-images': pdf(
    'Save the pictures inside a PDF at their original quality. JPEG photos come out as the exact JPEG stored in the file; other images are decoded and saved as lossless PNG, with transparency where the PDF has it.',
    'Set the smallest size to keep, so icons and tiny decorations are skipped.',
    ['Getting the photos out of a report or brochure', 'Recovering images when you only have the PDF', 'Checking the resolution of images before printing'],
    [['Why are some images missing?', 'Images smaller than your limit, masks that only shape other images, and a few formats this tool can\'t decode (fax-style CCITT and JBIG2 scans, unusual color spaces) are skipped. The summary counts them.'],
      ['Why did I get a .jp2 file?', 'That image is stored as JPEG 2000. It is saved as is; most image editors and macOS Preview can open it.'],
      ['Are the images exactly as in the PDF?', 'JPEGs are byte for byte. PNGs hold the same pixels, but the PDF may show an image smaller, cropped or recolored on the page.'], LOCKED],
  ),
  'text-to-pdf': [
    'Turn plain text into a clean PDF. Type or paste in the box, or drop .txt files. Lines wrap at the margin, your line breaks and indentation are kept, and long text flows onto new pages.',
    ['Type or paste text in the box, or drop .txt files below it (or press Load sample).', 'Pick the font, size, page size and margin. Courier keeps columns lined up, as in code or plain-text tables.', 'Download the PDF.'],
    ['Printing notes, logs or plain-text letters', 'Turning a README or a chat export into a PDF', 'Submitting text where only PDFs are accepted'],
    [FONTS, ['Can I convert several text files?', 'Yes. Each file, plus the text in the box if any, becomes its own PDF.'], PRIVATE],
  ],
  'markdown-to-pdf': [
    'Turn Markdown into a tidy PDF: headings, bold, italic, links, lists, task lists, quotes, code blocks, tables and rules, using GitHub-flavored Markdown.',
    ['Type or paste Markdown in the box, or drop .md files below it (or press Load sample).', 'Pick the font, size, page size and margin.', 'Download the PDF.'],
    ['Printing a README or meeting notes', 'Sharing documentation with people who don\'t read Markdown', 'Turning notes from Obsidian or a gist into a document'],
    [['Are images and tables included?', 'Images are left out. Tables are printed row by row, with | between cells, rather than as a grid.'],
      ['Are links clickable?', 'Link text is blue and underlined, but the PDF holds no clickable links.'], FONTS, PRIVATE],
  ],
  'html-to-pdf': [
    'Turn HTML into a readable PDF. The structure is kept (headings, paragraphs, lists, quotes, code, bold, italic and links) and laid out with clean, consistent typography.',
    ['Paste HTML in the box, or drop .html files below it (or press Load sample).', 'Pick the font, size, page size and margin.', 'Download the PDF.'],
    ['Saving an email template or article as a document', 'Printing HTML exported from another app', 'Archiving help pages as PDFs'],
    [['Does it apply my CSS?', 'No. CSS, images, scripts and the page\'s own layout are ignored, and only the text structure is laid out. For a pixel-exact copy of a web page, open it in your browser and use Print → Save as PDF.'],
      ['Does it fetch the page from a URL?', 'No. Paste or drop the HTML itself; nothing is downloaded or uploaded.'], FONTS, PRIVATE],
  ],

  // ---------- pages ----------
  'pdf-merge': [
    'Join two or more PDFs into one, in the order you set. Every page keeps its size and orientation, and the result takes its title and author from the first file.',
    ['Drop two or more PDFs on the left, or click to choose them.', 'Put them in order with ↑: the first file in the list comes first.', 'Download merged.pdf.'],
    ['Combining scanned pages into one document', 'Joining a cover letter, CV and references', 'Collecting invoices for a month into one file'],
    [KEPT, LOCKED, ['How many files can I merge?', 'There is no fixed limit: the work happens in your browser\'s memory, so hundreds of ordinary PDFs are fine.'], PRIVATE],
  ],
  'pdf-split': pdf(
    'Split a PDF into several files: one per page, one per N pages, or one per range you write, such as 1-3; 4-6; 7-end. Each file is named after the pages it holds.',
    'Choose how to split. For Every N pages, enter N. For Custom ranges, write ranges separated by semicolons.',
    ['Separating a scanned stack into documents', 'Sending one chapter of a report', 'Splitting a statement into monthly parts'],
    [KEPT, RANGES, LOCKED],
  ),
  'pdf-extract': pdf(
    'Make a new PDF from just the pages you list, in the order you list them, or save each of those pages as its own file. Repeating a page number repeats the page.',
    'Write the pages to keep, such as 1-3, 7. Tick One file per page to get separate files.',
    ['Sending only the pages that matter', 'Pulling a signed page out of a contract', 'Making a short excerpt of a long report'],
    [KEPT, RANGES, LOCKED],
  ),
  'pdf-delete-pages': pdf(
    'Remove pages from a PDF for good. The pages you keep are copied into a fresh file, so the deleted pages\' content isn\'t left hidden inside it, as it can be with some editors.',
    'Write the pages to delete, such as 2, 5-7.',
    ['Removing blank or duplicate scans', 'Dropping a confidential page before sharing', 'Cutting the ads out of a downloaded document'],
    [['Are deleted pages really gone?', 'Yes. Only the pages you keep are copied into the new file, so the removed pages and their text and images are not in it.'], KEPT, RANGES, LOCKED],
  ),
  'pdf-delete-blank': pdf(
    'Find and remove empty pages, such as the blank backs of a double-sided scan. Each page is rendered small and checked for ink, and pages with almost none are dropped. The summary lists the page numbers it removed.',
    'Choose the sensitivity: Strict removes only completely empty pages, Normal allows a few stray pixels, and Loose allows scanner dust and faint show-through.',
    ['Cleaning up duplex scans', 'Removing separator pages', 'Tidying PDFs exported with empty pages'],
    [['What counts as blank?', 'A page where almost no pixels are darker than light gray: none at all for Strict, up to 0.08% of the page for Normal, and up to 0.4% for Loose.'],
      ['Could it remove a page I want?', 'A page with only a page number or a faint header can count as blank under Normal or Loose. Use Strict to keep those, and check the list of removed pages in the result.'], KEPT, LOCKED],
  ),
  'pdf-reorder': pdf(
    'Put the pages of a PDF in a new order by writing it out, such as 3, 1, 2, 4-end. Pages you leave out go at the end in their original order, or are dropped if you choose.',
    'Write the new order. Choose what happens to the pages you didn\'t mention.',
    ['Fixing pages scanned out of order', 'Moving an appendix or cover page', 'Putting the summary first'],
    [['Do I have to list every page?', 'No. List the pages you want to move to the front; the rest follow in their original order unless you choose Drop them.'], KEPT, RANGES, LOCKED],
  ),
  'pdf-organizer': pdf(
    'Rearrange a PDF in one step: write the pages in the order you want, repeat pages, rotate single pages with @90, @180 or @270, and insert blank pages with "blank". Pages you don\'t list are left out.',
    'Write the program, such as 1-3, blank, 5@90, 4, 6-end.',
    ['Preparing a document for printing', 'Adding blank pages for notes', 'Fixing a mixed-up scan in one pass'],
    [['How do I rotate one page?', 'Add @ and an angle after it: 5@90 turns page 5 a quarter turn clockwise, and 2-4@180 turns pages 2 to 4 upside down.'],
      ['How big is a blank page?', 'The same size as the page before it (A4 if it comes first).'], KEPT, RANGES, LOCKED],
  ),
  'pdf-rotate': pdf(
    'Rotate some or all pages of a PDF by 90° either way or by 180°. The rotation is added to each page\'s current rotation, and nothing is redrawn or re-compressed.',
    'Choose the rotation and the pages to turn.',
    ['Fixing sideways scans', 'Turning landscape tables upright', 'Correcting a PDF from a phone camera'],
    [['Is rotating lossless?', 'Yes. Only the page\'s rotation setting changes; its text, images and quality stay exactly the same.'], RANGES, LOCKED],
  ),
  'pdf-duplicate': pdf(
    'Repeat pages of a PDF: put the copies right after each original page, or add them at the end. Choose up to 50 copies.',
    'Write the pages to duplicate, how many copies, and where they go.',
    ['Printing several copies of a form within one file', 'Repeating a cover sheet', 'Making practice sheets'],
    [KEPT, RANGES, LOCKED],
  ),
  'pdf-reverse': pdf(
    'Reverse the order of a PDF\'s pages, so the last page comes first. Handy when a scanner or printer delivers a stack back to front.',
    'There is nothing to set: the result is ready as soon as the file is added.',
    ['Fixing a stack scanned in reverse', 'Printing so pages come out in order', 'Reading a log newest first'],
    [KEPT, LOCKED],
  ),
  'pdf-extract-odd-even': pdf(
    'Keep only the odd pages (1, 3, 5…) or only the even pages (2, 4, 6…) of a PDF. Useful for printing double-sided on a printer that can only print one side at a time.',
    'Choose Odd pages or Even pages.',
    ['Manual double-sided printing', 'Separating fronts and backs of a scan', 'Splitting interleaved documents'],
    [['How do I print double-sided by hand?', 'Print the odd pages, put the stack back in the tray turned over, then print the even pages. Check the first page to see which way your printer feeds.'], KEPT, LOCKED],
  ),
  'pdf-interleave': [
    'Combine a PDF of front sides and a PDF of back sides into one document in the right order: front 1, back 1, front 2, back 2… This is the fix for scanners that only scan one side at a time.',
    ['Drop the fronts PDF first, then the backs PDF (use ↑ to swap them).', 'Tick the reverse option if you scanned the backs by flipping the whole stack, which gives them in reverse.', 'Download the combined PDF.'],
    ['Single-sided document feeders', 'Double-sided paperwork scanned in two passes', 'Merging separately printed odd and even pages'],
    [['What if the counts differ?', 'Pages are paired as far as both files go, and the extra pages of the longer file are added at the end. The result says so.'], KEPT, LOCKED, PRIVATE],
  ],

  // ---------- layout ----------
  'pdf-n-up': pdf(
    'Print several pages on one sheet: 2, 4, 6, 8, 9 or 16 pages per sheet, in reading order, on A4, Letter or another size. Each page is scaled to fit its cell and keeps its orientation.',
    'Choose the pages per sheet, the sheet size, the margin and gap, and whether to draw a border around each page.',
    ['Handouts of slides', 'Saving paper when proofreading', 'Overview sheets of a long document'],
    [['Is the sheet portrait or landscape?', 'Whichever suits the grid: 2 portrait pages side by side give a landscape sheet, 4 give a portrait sheet. Landscape pages are stacked to match.'],
      ['Is the text still selectable?', 'Yes. Pages are placed as vector graphics, not images, so text stays sharp and searchable.'], LOCKED],
  ),
  'pdf-booklet': pdf(
    'Arrange a PDF\'s pages for a folded booklet: two pages per sheet side, in the order that comes out right when you print double-sided, fold the stack in half and staple the spine. Blank pages are added to make a multiple of 4.',
    'Choose the sheet size (Twice the page width keeps pages at their original size) and the binding side.',
    ['Zines and event programs', 'Printing a small manual or a recipe booklet', 'Wedding and order-of-service booklets'],
    [['How do I print it?', 'Print double-sided and choose flip on the short edge. Stack the sheets as they come out, fold them in half and staple along the fold.'],
      ['Why are there blank pages?', 'Each folded sheet holds 4 pages, so the page count is rounded up to a multiple of 4 with blanks at the end.'],
      ['What is Right binding for?', 'Right-to-left scripts such as Arabic and Hebrew, and manga, where the booklet opens from the other side.'], LOCKED],
  ),
  'pdf-crop': pdf(
    'Trim the edges of PDF pages by a set amount on each side, in mm, points, inches or percent. Write one value for all sides, or up to four (top, right, bottom, left), like CSS.',
    'Enter how much to trim, choose the unit, and the pages to crop.',
    ['Removing wide white margins for reading on a tablet', 'Cutting crop marks off print files', 'Focusing on a figure or table'],
    [['Is the trimmed part deleted?', 'No. Cropping sets the visible area of the page (its crop box), as every PDF editor does. The content outside is hidden, not removed, so don\'t crop to hide sensitive information: use Redact PDF.'],
      ['Does it work on rotated pages?', 'Yes. Top, right, bottom and left mean the sides as you see the page.'], RANGES, LOCKED],
  ),
  'pdf-resize': pdf(
    'Change the page size of a PDF to A4, Letter, Legal, A3, A5, B5, Tabloid or a custom size. The content is scaled to fit and centered, links move with it, and each page keeps its orientation unless you choose one.',
    'Pick the size (or Custom and type width × height in mm), the orientation and the pages.',
    ['Turning Letter documents into A4 for printing in Europe', 'Making mixed-size scans uniform', 'Fitting pages to a print shop\'s format'],
    [['Is the content stretched?', 'No. It is scaled evenly to fit inside the new size and centered, so a page with a different shape gets white space on two sides.'], RANGES, LOCKED],
  ),
  'pdf-margins': pdf(
    'Add white space around PDF pages: the same on every side, or different amounts for top, right, bottom and left. The page gets bigger and the content stays its original size.',
    'Enter the margin (one value, or top, right, bottom, left), the unit and the pages.',
    ['Room for binding or hole punching', 'Space for handwritten notes', 'Keeping printers from clipping the edges'],
    [['Does it shrink the content?', 'No. The page grows around the content. To keep the original page size, use Resize PDF Pages afterwards, which scales everything to fit.'], RANGES, LOCKED],
  ),

  // ---------- stamp & sign ----------
  'pdf-watermark': pdf(
    'Stamp text such as CONFIDENTIAL or DRAFT across PDF pages: centered, tiled, at the top or at the bottom, at any angle, size, color and opacity. It reads upright on rotated pages too.',
    'Type the text, then set the size, opacity, angle, color, layout, font and pages.',
    ['Marking drafts and confidential documents', 'Branding PDFs you share', 'Making copies that are clearly samples'],
    [['Can someone remove the watermark?', 'A determined person with a PDF editor can. It is drawn on top of the page as text, not merged into it. For copies that must not be edited, also use Protect PDF or Restrict PDF Permissions.'], FONTS, LOCKED],
  ),
  'pdf-page-numbers': pdf(
    'Add page numbers in the style you choose: 1, Page 1, Page 1 of 10, 1 / 10 or - 1 -, at any corner or the center, or on the outside corners for printed books. Skip cover pages and start at any number.',
    'Choose the position and format, the first number, how many pages to skip, the size, margin, color and font.',
    ['Numbering a report, thesis or manual', 'Adding numbers to merged documents', 'Book-style numbering for printing'],
    [['How do I leave the cover unnumbered?', 'Set Skip the first pages to 1. Numbering then starts on page 2, with the first number you choose.'],
      ['What does Outside corner do?', 'Odd pages get the number at the bottom right and even pages at the bottom left, so numbers are on the outer edge when printed double-sided.'], LOCKED],
  ),
  'pdf-header-footer': pdf(
    'Add a running header and footer to PDF pages, with tokens for the page number {n}, page count {total}, today\'s date {date} and the file name {file}. Align them left, center or right.',
    'Write the header and footer (leave one empty to skip it), and set the alignment, size, margin, color, font and pages.',
    ['Adding the document name to every page', 'Dating printouts', 'Page X of Y footers on reports'],
    [['Which tokens can I use?', '{n} is the page number, {total} the page count, {date} today\'s date as YYYY-MM-DD, and {file} the PDF\'s file name.'], FONTS, LOCKED],
  ),
  'pdf-add-date': pdf(
    'Stamp a date on PDF pages, today\'s or one you enter, in the format you choose, with an optional label such as "Received: ". Put it in any corner or the center, on the first page or all of them.',
    'Set the label, the date (empty means today), the format, position, size, margin, color and pages.',
    ['Received and filed stamps', 'Dating forms and invoices', 'Marking the version date of a document'],
    [['How do I enter a date?', 'Type it as YYYY-MM-DD, such as 2026-12-05, then pick how it is shown with Format. Leave it empty to use today\'s date.'], LOCKED],
  ),
  'pdf-bates': [
    'Add Bates numbers, the page IDs used in legal discovery, such as ABC000001. Numbering continues from one PDF to the next in the order of the list, so a whole production gets one unbroken sequence.',
    ['Drop the PDFs, and put them in order with ↑.', 'Set the prefix, first number, digits, suffix, position, size, margin and color.', SAVE],
    ['Legal discovery and case files', 'Numbering pages across a set of exhibits', 'Audit and compliance document sets'],
    [['Does numbering continue across files?', 'Yes. If the first PDF has 12 pages and starts at 1, the second PDF starts at 13. Each result shows its first and last number.'],
      ['Is the number searchable?', 'Yes. It is real text in Helvetica Bold, so you can search the PDFs for a Bates number.'], LOCKED, PRIVATE],
  ],
  'pdf-sign': [
    'Place your signature on a PDF: an image of your handwritten signature, or your name typed in an italic script. Choose the page, the position and the size, and add the date under it if you like.',
    ['Drop the PDF and an image of your signature (or choose Typed name and type it).', 'Set the page (last by default), the position and the width. Keep Make white transparent on for photos or scans of a signature on paper.', 'Download the signed PDF.'],
    ['Signing forms and letters without printing', 'Adding initials to every page', 'Approving documents on the go'],
    [['Is this a legal digital signature?', 'It is a visual signature, like signing on paper, which is accepted for many everyday forms. It is not a cryptographic digital signature (with a certificate) that proves who signed and that nothing changed afterwards.'],
      ['How do I get a good signature image?', 'Sign in black ink on white paper, photograph it in good light, and add the photo here. Make white transparent removes the paper; Signature Extractor can tidy it further.'],
      ['How do I sign several pages?', 'Write the pages, such as 1-3, last or all.'], PRIVATE],
  ],

  // ---------- protect & clean ----------
  'pdf-protect': [
    'Lock a PDF with a password using AES-256 encryption, the strongest the PDF format offers. Add an owner password too if you want to block printing, copying or editing.',
    ['Drop one or more PDFs.', 'Type the password to open it. Optionally type an owner password and set what readers may do, then press Run.', SAVE],
    ['Emailing contracts, payslips and medical records', 'Sharing files through cloud storage', 'Meeting a company\'s rule to encrypt documents'],
    [['How strong is it?', 'AES-256 with a modern key derivation (PDF 2.0, revision 6). The weak point is the password: use a long one, as a short password can be guessed.'],
      ['What does the owner password do?', 'It controls the permissions. With an owner password set, readers who open the file with the normal password are limited to what you allowed. Without one, the file opens with full rights.'],
      ['Which apps can open it?', 'Every current PDF reader: Acrobat, Preview, Chrome, Edge, Firefox and phones. Very old readers from before 2008 don\'t support AES-256.'],
      ['Can I get the file back if I forget the password?', 'No. There is no way to recover it, so keep the password somewhere safe.'], PRIVATE],
  ],
  'pdf-unlock': [
    'Remove the password from a PDF you can open, so it opens without asking. It also lifts printing, copying and editing restrictions. You need the password; this tool doesn\'t guess or crack it.',
    ['Drop one or more PDFs.', 'Type the password and press Run.', SAVE],
    ['Removing a password before archiving', 'Combining protected statements with other PDFs', 'Printing a PDF that blocks printing'],
    [['What if I don\'t know the password?', 'Then the PDF can\'t be opened. Ask whoever sent it. PDFs that only have restrictions (no password to open) unlock without one.'],
      ['Is the content changed?', 'No. Only the encryption is removed; pages, text and images stay as they were.'], PRIVATE],
  ],
  'pdf-change-password': [
    'Replace the password of a protected PDF: open it with the current password and save it with a new one, encrypted with AES-256.',
    ['Drop one or more PDFs.', 'Type the current password and the new one, then press Run.', SAVE],
    ['Rotating passwords on shared documents', 'Replacing a weak password', 'Re-sending a file to a new recipient'],
    [['Are the old restrictions kept?', 'No. The new file uses the new password for opening and for full access. Use Restrict PDF Permissions afterwards to limit printing or copying.'], ['How strong is it?', 'AES-256, the strongest the PDF format offers. Use a long password.'], PRIVATE],
  ],
  'pdf-restrict': [
    'Limit what readers can do with a PDF that still opens without a password: block printing, copying text, editing, or comments and form filling. Changing these settings needs the owner password you set.',
    ['Drop one or more PDFs.', 'Set an owner password and tick what readers may do, then press Run.', SAVE],
    ['Sharing a document people can read but not copy', 'Publishing a form people can fill in but not edit', 'Discouraging printing of drafts'],
    [['How strict are the restrictions?', 'Readers such as Acrobat, Preview and browsers respect them, but they rely on the reader honoring them: some tools ignore them. For real secrecy, use Protect PDF with a password to open.'], PRIVATE],
  ],
  'pdf-redact': [
    'Black out words in a PDF for real. Pages with a match are replaced by an image of the page with black boxes over the matches, so the hidden text is gone from the file, not just covered. Pages without a match are kept as they are.',
    ['Drop one or more PDFs.', 'Type the words or phrases to remove, one per line, or choose to find email addresses and phone numbers. Set Match case and Whole words, then press Run.', 'Check the result, then download it.'],
    ['Removing names and account numbers before sharing', 'Publishing documents under privacy rules', 'Sharing a contract without the prices'],
    [['Is it really secure?', 'For the redacted pages, yes: they become images with black boxes, so the words can\'t be selected, searched or recovered. Document metadata and bookmarks are not copied to the result either.'],
      ['Why does a redacted page look like a scan?', 'Because it now is one. Turning the page into an image is what removes the hidden text. Use 300 DPI for small print.'],
      ['Why wasn\'t a word found?', 'Matching reads the PDF\'s text layer, so words inside images (such as scans) are not found, and Whole words only skips matches inside longer words. Check the result before sharing.'], PRIVATE],
  ],
  'pdf-remove-metadata': pdf(
    'Strip the hidden details from a PDF: title, author, subject, keywords, the app that made it, creation and edit dates, and the XMP metadata block. The pages stay exactly as they are.',
    'There is nothing to set: the result lists what was removed.',
    ['Sharing documents anonymously', 'Removing an author name before publishing', 'Cleaning files before submitting them'],
    [['What exactly is removed?', 'The document information dictionary (title, author, subject, keywords, creator, producer and dates), the XMP metadata stream, and page-level metadata and app data (PieceInfo).'],
      ['Is anything else hidden in a PDF?', 'Possibly: comments, form data, attachments and text hidden behind images. Check with PDF Structure Inspector and PDF Attachment Extractor, and use Redact PDF to remove text.'], LOCKED],
  ),
  'pdf-flatten': pdf(
    'Make the answers in a filled-in PDF form part of the page, so they print correctly and can no longer be changed. The fields disappear and their values stay as ordinary page content.',
    'There is nothing to set: the result says how many fields were flattened.',
    ['Sending a completed form that shouldn\'t be edited', 'Making form answers show up in every viewer and printer', 'Preparing forms for merging'],
    [['Can I undo it?', 'Not in the flattened file: the fields are gone. Keep the original if you may need to change an answer.'], LOCKED],
  ),
  'pdf-compress': [
    'Shrink a PDF by re-encoding its images as JPEG at the quality you choose, and scaling down oversized ones. Only images that really get smaller are replaced, and if the PDF can\'t be made smaller you get the original back.',
    ['Drop one or more PDFs.', 'Choose the image quality and the largest image size, then press Run.', SAVE],
    ['Email attachments over a size limit', 'Upload forms with a maximum file size', 'Slimming down scanned documents'],
    [['How much smaller will it get?', 'It depends on the images: scans and photo-heavy PDFs often shrink by half or more. PDFs that are mostly text and fonts change little, because only images are re-encoded.'],
      ['Does text get blurry?', 'No. Text and vector graphics are left alone; only pictures are re-encoded.'],
      ['Which images are left alone?', 'CMYK and color-managed JPEGs, JPEG 2000, masks and a few special formats, so their colors stay correct.'], LOCKED, PRIVATE],
  ],

  // ---------- inspect ----------
  'pdf-inspector': pdf(
    'See a PDF\'s document properties (title, author, subject, keywords, creator, producer and dates) plus its XMP metadata, and change any of the main fields. Leave a field empty to keep its current value.',
    'Read the report. To change fields, type new values and download the updated PDF.',
    ['Fixing the title shown in browser tabs and search results', 'Checking who made a document and when', 'Setting keywords for a document library'],
    [['Why does the browser tab show a strange title?', 'Browsers show the PDF\'s Title property when it has one. Set a clear title here.'],
      ['How do I clear a field?', 'This tool sets fields. To remove all of them, use Remove PDF Metadata.'], LOCKED],
  ),
  'pdf-page-counter': read(
    'Count the pages of one PDF or a hundred at once, with file sizes and a total. Even password-protected PDFs can be counted.',
    'Read the table: one row per file, and a total when there are several.',
    ['Quoting print and translation jobs', 'Checking page limits for submissions', 'Counting pages in a folder of scans'],
    [['Does it open protected PDFs?', 'Yes, for counting: the page structure isn\'t encrypted, so no password is needed.']],
  ),
  'pdf-page-dimensions': read(
    'List the size and orientation of every page in a PDF, in millimeters, inches and points, with the paper name (A4, Letter, Legal…). Runs of identical pages are grouped, so mixed-size documents are easy to spot.',
    'Read the table: each row is a page or a run of same-size pages.',
    ['Checking a file before printing', 'Finding the odd page in a scanned document', 'Confirming a submission is A4 or Letter'],
    [['What does rotated mean?', 'The page has a rotation setting, so it is shown turned. Sizes are given as you see the page.'],
      ['Why does it say Custom?', 'The page doesn\'t match a common paper size within 2 mm.']],
  ),
  'pdf-version': read(
    'Check a PDF\'s version and what it declares: PDF/A (archiving), PDF/X (print) and PDF/UA (accessibility), fast web view, encryption strength, object streams, incremental saves, and the apps that made it.',
    'Read the report for each file.',
    ['Checking archiving requirements (PDF/A)', 'Confirming a print file meets PDF/X', 'Seeing whether encryption is weak'],
    [['Does it validate PDF/A?', 'No. It shows what the file claims in its metadata. Full validation needs a dedicated validator such as veraPDF.'],
      ['Why are there two versions?', 'A PDF\'s header can say one version while its catalog raises it to a newer one when the file was updated. The newer one counts.']],
  ),
  'pdf-fonts': read(
    'List the fonts used in a PDF: name, type (TrueType, Type 1, Type 0…), whether each is embedded or subset, its encoding and the pages that use it. Non-embedded fonts are flagged, since they look different on other computers.',
    'Read the table. Check the Embedded column before sending a file to print.',
    ['Print preflight', 'Finding why text looks different on another computer', 'Checking a font license (which fonts are inside)'],
    [['What does subset mean?', 'Only the characters the document uses are embedded, which keeps files small. The name in the file starts with six letters and a +, which the table removes.'],
      ['Why does a font show "in forms or patterns"?', 'It is used inside a reusable graphic (a form XObject) rather than directly on a page.'],
      ['Can I open protected PDFs?', 'Yes. Font names are readable even when the content is encrypted.']],
  ),
  'pdf-attachments': [
    'Save the files attached inside a PDF, such as spreadsheets, invoices in XML (ZUGFeRD, Factur-X) or source files, from the document\'s attachment list and from attachment comments on pages.',
    [DROP, 'The summary says how many attachments each PDF has.', SAVE],
    ['Getting the XML out of an e-invoice', 'Recovering files embedded in a report', 'Checking a PDF for hidden attachments before opening them'],
    [['Are attachments safe to open?', 'They are files like any other: only open those you expect, and scan unknown executables before running them.'], LOCKED, MANY, PRIVATE],
  ],
  'pdf-color-space': read(
    'See which color spaces each page uses (RGB, CMYK, gray, spot colors such as Pantone, ICC profiles and images), with a verdict for print: CMYK only, RGB, or mixed.',
    'Read the verdict, then the page-by-page table.',
    ['Preflight before sending to a print shop', 'Finding RGB images in a CMYK document', 'Checking that spot colors are named correctly'],
    [['How does it find the colors?', 'It reads each page\'s drawing instructions and the color spaces of its images. Colors used only inside reusable graphics (form XObjects) may not be listed.'],
      ['Why does my print shop want CMYK?', 'Printing presses mix cyan, magenta, yellow and black ink. RGB colors get converted, which can shift bright colors.']],
  ),
  'pdf-structure': read(
    'Look inside a PDF: object and stream counts, images, fonts, cross-reference type, incremental saves, encryption, tagging, language, bookmarks, form fields, annotations, attachments, JavaScript, layers and page labels.',
    'Read the report for each file.',
    ['Checking a suspicious PDF for JavaScript or attachments', 'Accessibility checks (tagged, language)', 'Debugging PDFs made by your own code'],
    [['Why flag JavaScript?', 'Most documents have no reason to run code. PDFs with JavaScript are worth opening only in a browser viewer, which doesn\'t run it.'],
      ['What are incremental saves?', 'Some apps save changes by appending to the file. Earlier versions of the content can remain inside, which matters before sharing.']],
  ),
  'pdf-size-analyzer': read(
    'Find out what makes a PDF big: the space taken by images, fonts, page content, color profiles, metadata and attachments, with the largest images listed and tips on what to shrink.',
    'Read the breakdown and the largest images.',
    ['Deciding how to shrink a PDF for email', 'Finding an oversized image in a report', 'Checking the cost of embedded fonts'],
    [['Why don\'t the parts add up to the file size?', 'Sizes are measured per object as stored; the file also holds an index and padding, and compressed object groups are counted by their contents.'],
      ['How do I make it smaller?', 'If images dominate, use Compress PDF. If attachments do, extract and remove them.']],
  ),
  'pdf-word-counter': read(
    'Count the words in a PDF, with characters, sentences, average words per page, reading and speaking time, and an optional page-by-page table.',
    'Read the totals, and the per-page table if you ticked it.',
    ['Checking essay and article limits', 'Quoting translation work', 'Estimating reading time for a document'],
    [['Why is the count zero?', 'The PDF is probably a scan, made of images of pages. Words can only be counted in PDFs with real text.'],
      ['How is reading time worked out?', 'Words divided by 238 per minute for reading and 130 per minute for speaking, typical adult rates.']],
  ),
  'pdf-compare': [
    'Compare the text of two PDFs page by page and see what changed: lines only in the first file start with -, lines only in the second start with +, with the page they are on and a side-by-side summary of both files.',
    ['Drop the original PDF first, then the changed one.', 'Leave Ignore spacing differences on to skip changes in spaces only.', 'Read the report, or copy it.'],
    ['Checking what changed between contract drafts', 'Reviewing edits to a policy', 'Confirming two exports are the same'],
    [['Does it compare images and layout?', 'No, only the text. Moved images, changed colors or new fonts don\'t show up.'],
      ['Why are many lines marked as changed?', 'If pages were added or removed, every later page shifts. Compare the page counts first, then remove the extra pages with Delete Pages.'], PRIVATE],
  ],
};

const EDITOR = (intro: string, first: string): G => [intro, ['Drop a PDF on the page.', first, 'Select an edit to move it, resize it from its corner, or set its color, stroke, fill and font in the Style panel; Delete removes it. Use the page list to reorder, rotate or remove pages.', 'Press Save PDF to download the edited file.'], ['Filling in forms that have no fields', 'Marking up a document for review', 'Hiding details on a printout', 'Adding a signature image'], EDIT_FAQ];
const EDIT_FAQ: QA[] = [
  ['Does White-out remove the text underneath?', 'No. It draws a white box over the page, so the text is still in the file and can be copied or found by search. To remove text for real, use Redact PDF.'],
  ['Is the added text real text?', 'Yes. It is written in Helvetica, Times or Courier (regular or bold), so it stays sharp and can be selected and searched. Characters outside Western European letters print as "?".'],
  ['Are highlights PDF comments?', 'They are drawn into the page, so every viewer and printer shows them. They are not comment annotations that a PDF app lists or can resolve.'],
  ['Can I undo?', 'Yes: Undo and Redo in the bar, or ⌘Z and ⇧⌘Z. Nothing changes in your file until you press Save PDF, and the original is never modified.'],
  PRIVATE,
];
GUIDES['pdf-editor'] = EDITOR('Edit a PDF in your browser: type text anywhere on the page, draw freehand, lines, arrows, boxes, ellipses, highlights and white-out, place an image such as your signature, and reorder, rotate or delete pages. Save writes a new PDF; the original stays untouched.', 'Pick a tool: Text, then click where it goes; Box, Highlight or White-out, then drag over the page; Image…, choose a picture, then click to place it.');
GUIDES['pdf-annotate'] = EDITOR('Mark up a PDF for review: highlight passages, draw boxes around problems, and type notes where they belong. It opens with the Highlight tool ready, and you can also place images and reorder pages.', 'Drag over the text to highlight it. Switch to Box to circle an area, or Text to type a note.');
GUIDES['pdf-viewer'] = [
  'Read a PDF in the page, without uploading it: smooth scrolling through every page, zoom from 25% to 400%, fit to width, jump to a page and search the text. Press Present to show it full screen.',
  ['Drop a PDF on the page, or click to choose it.', 'Scroll, zoom with − and +, or type a page number. Type in Find to search: matching pages are outlined, and Enter jumps to the next one.', 'Press Present for full screen, and Close to open another file.'],
  ['Reading a PDF on a computer without a PDF app', 'Checking a file before sending it', 'Searching a long manual'],
  [['Can I select and copy text?', 'Not in this viewer: pages are drawn as images. Use PDF to Text to copy the text.'],
    ['Why does it ask for a password?', 'The PDF is encrypted. Remove the password with Unlock PDF first, if you know it.'],
    ['Is it fast with big files?', 'Pages are drawn only as they come into view, so even long documents open quickly.'], PRIVATE],
];
GUIDES['pdf-presentation'] = [
  'Present a PDF full screen, one slide at a time: slides exported from PowerPoint, Keynote or Google Slides, or any document. Each page is scaled to fill the screen, and the keyboard or a click moves through it.',
  ['Drop a PDF on the page, or click to choose it.', 'Press Start presentation, or click a slide to start from it.', 'Use →, Space or a click on the right to go forward, ← or a click on the left to go back, Home and End to jump, and Esc to finish.'],
  ['Presenting from a borrowed or locked-down computer', 'Showing slides without PowerPoint', 'Running a PDF on a big screen'],
  [['Does it work with clickers?', 'Most presentation clickers send Page Down and Page Up or the arrow keys, which all work.'],
    ['Can I see speaker notes?', 'No. Only the slides are shown. Export notes pages separately if you need them.'], PRIVATE],
];

GUIDES['pdf-studio'] = [
  'Open a PDF to read it page by page, then send the same file to the tool for the next job: edit, annotate, sign, merge, split, compress, reorder, rotate, number, watermark, protect or convert it. The file stays in this tab the whole way.',
  ['Drop a PDF on the page.', 'Scroll the pages, or click a thumbnail to jump; zoom with − and +.', 'Pick a tool in the Open in list. It opens with your file already loaded.'],
  ['Checking a document before you change it', 'Finding the right PDF tool without searching', 'Doing several jobs to one file in a row'],
  [['Do I have to upload the file again in the next tool?', 'No. The studio hands the open file to the tool you pick, inside this browser tab.'], ['Can it open password-protected PDFs?', 'Not yet. Remove the password with Unlock PDF first, then open the result here.'], PRIVATE],
];
export const PDF = GUIDES;
