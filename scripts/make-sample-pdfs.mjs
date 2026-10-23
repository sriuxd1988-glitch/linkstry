// Builds the sample PDFs used by the PDF tools' examples (public/samples)
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { writeFileSync } from 'node:fs';

async function make(file, title, pages) {
  const doc = await PDFDocument.create();
  doc.setTitle(title);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  pages.forEach((p, i) => {
    const page = doc.addPage(p.landscape ? [841.89, 595.28] : [595.28, 841.89]);
    const { height } = page.getSize();
    page.drawRectangle({ x: 0, y: height - 90, width: page.getWidth(), height: 90, color: rgb(0.31, 0.27, 0.9) });
    page.drawText(title, { x: 50, y: height - 55, size: 22, font: bold, color: rgb(1, 1, 1) });
    page.drawText(p.heading, { x: 50, y: height - 140, size: 18, font: bold, color: rgb(0.1, 0.1, 0.2) });
    p.lines.forEach((line, k) => page.drawText(line, { x: 50, y: height - 180 - k * 22, size: 12, font, color: rgb(0.2, 0.2, 0.3) }));
    page.drawText(`Sample page ${i + 1}`, { x: 50, y: 40, size: 10, font, color: rgb(0.5, 0.5, 0.6) });
  });
  writeFileSync(`public/samples/${file}`, await doc.save());
}

const lorem = ['This is a sample document made for trying the PDF tools.', 'It contains a few pages of simple text, so you can merge,', 'split, rotate, number, watermark and convert it safely.', 'Everything runs in your browser - nothing is uploaded.'];
await make('sample-report.pdf', 'Quarterly Report', [
  { heading: '1. Summary', lines: lorem },
  { heading: '2. Sales', lines: ['Sales grew 12% compared with the previous quarter.', ...lorem.slice(2)] },
  { heading: '3. Costs', lines: ['Costs stayed flat thanks to lower shipping prices.', ...lorem.slice(1)] },
  { heading: '4. Chart (landscape page)', lines: ['This page is landscape, to show mixed page sizes.'], landscape: true },
  { heading: '5. Next steps', lines: ['Expand to two new regions next year.', ...lorem.slice(3)] },
]);
await make('sample-invoice.pdf', 'Invoice #2025-0417', [
  { heading: 'Invoice', lines: ['Bill to: Jane Smith, 42 Market Street', 'Item: Website design - $1,200.00', 'Item: Hosting (12 months) - $120.00', 'Total: $1,320.00', 'Due: 30 days'] },
  { heading: 'Terms', lines: ['Payment by bank transfer within 30 days.', 'Thank you for your business!'] },
]);
console.log('ok');

// An image-heavy "scan" for the Compress PDF example
{
  const { readFileSync } = await import('node:fs');
  const doc = await PDFDocument.create();
  doc.setTitle('Scanned photos');
  // A PNG page, like an uncompressed scan (made from the sample photo with: sips -s format png -Z 1200)
  const png = await doc.embedPng(readFileSync(process.env.SCAN_PNG));
  const page = doc.addPage([841.89, 595.28]);
  page.drawImage(png, { x: 20, y: 20, width: 801.89, height: 555.28 });
  writeFileSync('public/samples/sample-scan.pdf', await doc.save());
}
