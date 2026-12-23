import PDFDocument from 'pdfkit';

function formatMoney(amount) {
  return `BDT ${Number(amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatDate(value) {
  if (!value) return 'N/A';
  const dt = new Date(value);
  return Number.isNaN(dt.getTime()) ? String(value) : dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

/**
 * Generates an authoritative PartsBondhu Repair Invoice PDF buffer using PDFKit.
 */
export function generateRepairInvoicePdfBuffer({
  invoice,
  items = [],
  payments = [],
  warranties = [],
  jobCard = {},
  vehicle = null,
}) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 42, info: { Title: `PartsBondhu Invoice ${invoice.invoice_number}`, Author: 'PartsBondhu' } });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const navy = '#14213D';
    const red = '#C92A2A';
    const slate = '#475569';
    const lightBg = '#F3F5F8';
    const borderCol = '#CBD5E1';

    // Top Header Banner
    doc.rect(0, 0, doc.page.width, 84).fill(navy);
    doc.rect(0, 84, doc.page.width, 4).fill(red);

    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(20).text('PARTSBONDHU', 42, 22);
    doc.fillColor('#CBD5E1').font('Helvetica').fontSize(9).text('Find Every Part. Connect Every Seller. Verified Repair Billing', 42, 47);

    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(15).text('REPAIR INVOICE', 360, 22, { width: 193, align: 'right' });
    doc.fillColor('#F8FAFC').font('Helvetica').fontSize(10).text(invoice.invoice_number, 360, 42, { width: 193, align: 'right' });
    doc.fillColor('#FCA5A5').font('Helvetica-Bold').fontSize(8.5).text(`STATUS: ${String(invoice.payment_status || 'unpaid').toUpperCase()}`, 360, 58, { width: 193, align: 'right' });

    let y = 106;

    // Two-column info: Garage/Provider & Customer/Vehicle
    doc.roundedRect(42, y, 248, 92, 6).fillAndStroke(lightBg, borderCol);
    doc.roundedRect(304, y, 249, 92, 6).fillAndStroke(lightBg, borderCol);

    doc.fillColor(navy).font('Helvetica-Bold').fontSize(9).text('ISSUED BY GARAGE / PROVIDER', 54, y + 10);
    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(10.5).text(jobCard.garage_name || 'PartsBondhu Certified Workshop', 54, y + 25, { width: 224 });
    doc.fillColor(slate).font('Helvetica').fontSize(8.8)
      .text([jobCard.garage_address, jobCard.garage_area, jobCard.garage_city].filter(Boolean).join(', ') || 'Bangladesh Service Network', 54, y + 41, { width: 224 })
      .text(`Phone: ${jobCard.garage_phone || 'N/A'}`, 54, y + 66)
      .text(`Job Card: ${jobCard.job_card_number || invoice.job_card_id}`, 54, y + 78);

    doc.fillColor(navy).font('Helvetica-Bold').fontSize(9).text('BILLED TO & VEHICLE', 316, y + 10);
    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(10.5).text(jobCard.customer_name || 'Customer', 316, y + 25, { width: 224 });
    doc.fillColor(slate).font('Helvetica').fontSize(8.8)
      .text(`${jobCard.customer_phone || ''}  ${jobCard.customer_email || ''}`.trim(), 316, y + 41, { width: 224 });
    const vehicleLabel = vehicle
      ? `${vehicle.brand_name || ''} ${vehicle.model_name || ''} (${vehicle.vehicle_year || ''}) ${vehicle.registration_no ? `[${vehicle.registration_no}]` : ''}`
      : 'Vehicle Record Attached';
    doc.text(vehicleLabel, 316, y + 54, { width: 224 })
      .text(`Issued: ${formatDate(invoice.issued_at)}  |  Due: ${formatDate(invoice.due_date || invoice.issued_at)}`, 316, y + 78, { width: 224 });

    y += 110;

    // Diagnosis Summary
    if (jobCard.diagnosis) {
      doc.fillColor(navy).font('Helvetica-Bold').fontSize(9).text('INSPECTION & DIAGNOSIS SUMMARY', 42, y);
      y += 13;
      doc.fillColor(slate).font('Helvetica').fontSize(8.8).text(String(jobCard.diagnosis).slice(0, 320), 42, y, { width: 511 });
      y = doc.y + 10;
    }

    // Line items table header
    doc.rect(42, y, 511, 22).fill(navy);
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(8.5);
    doc.text('#', 50, y + 7, { width: 20 });
    doc.text('TYPE', 72, y + 7, { width: 65 });
    doc.text('DESCRIPTION', 142, y + 7, { width: 215 });
    doc.text('QTY', 362, y + 7, { width: 42, align: 'right' });
    doc.text('UNIT', 410, y + 7, { width: 65, align: 'right' });
    doc.text('TOTAL', 480, y + 7, { width: 65, align: 'right' });
    y += 22;

    items.forEach((item, idx) => {
      if (y > 700) {
        doc.addPage();
        y = 48;
      }
      const bg = idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF';
      doc.rect(42, y, 511, 22).fillAndStroke(bg, '#E2E8F0');
      doc.fillColor('#0F172A').font('Helvetica').fontSize(8.4);
      doc.text(String(idx + 1), 50, y + 7, { width: 20 });
      doc.text(String(item.item_type || 'item').toUpperCase(), 72, y + 7, { width: 65 });
      doc.text(String(item.description || '').slice(0, 48), 142, y + 7, { width: 215 });
      doc.text(String(Number(item.quantity || 1)), 362, y + 7, { width: 42, align: 'right' });
      doc.text(Number(item.unit_price || 0).toFixed(2), 410, y + 7, { width: 65, align: 'right' });
      doc.font('Helvetica-Bold').text(Number(item.total_price || 0).toFixed(2), 480, y + 7, { width: 65, align: 'right' });
      y += 22;
    });

    y += 14;
    if (y > 650) {
      doc.addPage();
      y = 48;
    }

    // Totals box
    const totalsX = 330;
    doc.roundedRect(totalsX, y, 223, 108, 6).fillAndStroke(lightBg, borderCol);
    const rows = [
      ['Subtotal', formatMoney(invoice.subtotal), false],
      ['Discount', `- ${formatMoney(invoice.discount)}`, false],
      ['Tax / VAT', formatMoney(invoice.tax), false],
      ['Total Amount', formatMoney(invoice.total_amount), true],
      ['Amount Paid', formatMoney(invoice.amount_paid), false],
      ['Amount Due', formatMoney(invoice.amount_due), true],
    ];
    let ty = y + 10;
    rows.forEach(([label, val, bold]) => {
      doc.fillColor(bold ? navy : slate).font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(bold ? 9.5 : 8.5);
      doc.text(label, totalsX + 12, ty, { width: 95 });
      doc.text(val, totalsX + 108, ty, { width: 103, align: 'right' });
      ty += 16;
    });

    // Left column: Payments & Warranties summary
    let leftY = y;
    doc.fillColor(navy).font('Helvetica-Bold').fontSize(9).text('PAYMENT TRANSACTIONS', 42, leftY);
    leftY += 14;
    if (payments.length === 0) {
      doc.fillColor(slate).font('Helvetica').fontSize(8.5).text('No payments recorded yet.', 42, leftY);
      leftY += 14;
    } else {
      payments.slice(0, 4).forEach((p) => {
        doc.fillColor('#0F172A').font('Helvetica').fontSize(8.2)
          .text(`${p.payment_method.toUpperCase()} (${p.payment_status}) - ${formatMoney(p.amount)} | Ref: ${p.transaction_reference}`, 42, leftY, { width: 270 });
        leftY += 13;
      });
    }

    leftY += 8;
    if (warranties.length > 0) {
      doc.fillColor(navy).font('Helvetica-Bold').fontSize(9).text('ISSUED WARRANTIES', 42, leftY);
      leftY += 14;
      warranties.slice(0, 3).forEach((w) => {
        doc.fillColor('#0F172A').font('Helvetica').fontSize(8.2)
          .text(`${w.warranty_type.replace('_', ' ').toUpperCase()}: ${w.warranty_description} (Valid until ${formatDate(w.end_date)})`, 42, leftY, { width: 270 });
        leftY += 13;
      });
    }

    // Footer
    doc.fillColor(slate).font('Helvetica').fontSize(8)
      .text(
        'This digital invoice is server-verified by PartsBondhu Repair Management System. All figures reflect authoritative database records.',
        42,
        doc.page.height - 52,
        { width: 511, align: 'center' }
      );

    doc.end();
  });
}
