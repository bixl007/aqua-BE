import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Invoice } from '../models/Invoice.js';
import { formatCurrency } from '../config/stripe.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Ensure invoices directory exists
const invoicesDir = path.join(__dirname, '../invoices');
if (!fs.existsSync(invoicesDir)) {
  fs.mkdirSync(invoicesDir, { recursive: true });
}

export async function generateInvoice(order) {
  try {
    // Check if invoice already exists
    const existingInvoice = await Invoice.findByOrderId(order.id);
    if (existingInvoice) {
      return existingInvoice;
    }

    const invoiceNumber = Invoice.generateInvoiceNumber();
    const fileName = `${invoiceNumber}.pdf`;
    const filePath = path.join(invoicesDir, fileName);

    // Create PDF
    const doc = new PDFDocument({ margin: 50 });
    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);

    // Company information
    const companyName = process.env.COMPANY_NAME || 'International Association for the Defense of Flowers Proveneya & Nahiara';
    const companyAddress = process.env.COMPANY_ADDRESS || 'FLOR_∞ - 28.1235° N, 15.4363° W - Gran Canaria';
    const companyEmail = process.env.COMPANY_EMAIL || 'partnerships@asociacionnahiara.org';
    const companyPhone = process.env.COMPANY_PHONE || '+34 625 50 18 67';
    const taxId = process.env.TAX_ID || '';

    // Header
    doc.fontSize(20).text(companyName, { align: 'left' });
    doc.fontSize(10).text(companyAddress, { align: 'left' });
    doc.text(`Email: ${companyEmail}`, { align: 'left' });
    doc.text(`Phone: ${companyPhone}`, { align: 'left' });
    if (taxId) {
      doc.text(`Tax ID: ${taxId}`, { align: 'left' });
    }

    doc.moveDown(2);

    // Invoice title
    doc.fontSize(16).text('INVOICE', { align: 'right' });
    doc.fontSize(10);
    doc.text(`Invoice Number: ${invoiceNumber}`, { align: 'right' });
    doc.text(`Order Number: ${order.order_number}`, { align: 'right' });
    doc.text(`Date: ${new Date(order.created_at).toLocaleDateString()}`, { align: 'right' });

    doc.moveDown(2);

    // Bill to
    doc.fontSize(12).text('Bill To:', { underline: true });
    doc.fontSize(10);
    doc.text(order.customer_name);
    doc.text(order.customer_email);
    if (order.customer_phone) {
      doc.text(order.customer_phone);
    }
    if (order.billing_address) {
      const addr = order.billing_address;
      if (addr.street) doc.text(addr.street);
      if (addr.city) doc.text(`${addr.city}${addr.postal_code ? `, ${addr.postal_code}` : ''}`);
      if (addr.country) doc.text(addr.country);
    }

    doc.moveDown(2);

    // Items table
    let yPosition = doc.y;
    const tableTop = yPosition;
    const itemHeight = 30;

    // Table header
    doc.fontSize(10).font('Helvetica-Bold');
    doc.text('Description', 50, yPosition);
    doc.text('SKU', 250, yPosition);
    doc.text('Qty', 320, yPosition);
    doc.text('Price', 370, yPosition, { width: 80, align: 'right' });
    doc.text('Total', 450, yPosition, { width: 80, align: 'right' });

    yPosition += 20;
    doc.moveTo(50, yPosition).lineTo(530, yPosition).stroke();
    yPosition += 10;

    // Table rows
    doc.font('Helvetica');
    let subtotal = 0;

    for (const item of order.items) {
      const itemTotal = item.unit_price * item.quantity;
      subtotal += itemTotal;

      doc.text(item.product_name, 50, yPosition, { width: 200 });
      doc.text(item.product_sku || 'N/A', 250, yPosition, { width: 70 });
      doc.text(item.quantity.toString(), 320, yPosition, { width: 50 });
      doc.text(formatCurrency(item.unit_price, order.currency), 370, yPosition, { width: 80, align: 'right' });
      doc.text(formatCurrency(itemTotal, order.currency), 450, yPosition, { width: 80, align: 'right' });

      yPosition += itemHeight;
    }

    // Table bottom line
    doc.moveTo(50, yPosition).lineTo(530, yPosition).stroke();
    yPosition += 20;

    // Totals
    doc.font('Helvetica-Bold');
    doc.text('Subtotal:', 370, yPosition, { width: 80, align: 'right' });
    doc.text(formatCurrency(subtotal, order.currency), 450, yPosition, { width: 80, align: 'right' });
    yPosition += 20;

    // Tax (if applicable - adjust as needed)
    const tax = 0; // Add tax calculation if needed
    if (tax > 0) {
      doc.text('Tax:', 370, yPosition, { width: 80, align: 'right' });
      doc.text(formatCurrency(tax, order.currency), 450, yPosition, { width: 80, align: 'right' });
      yPosition += 20;
    }

    doc.moveTo(370, yPosition).lineTo(530, yPosition).stroke();
    yPosition += 10;

    doc.fontSize(12);
    doc.text('Total:', 370, yPosition, { width: 80, align: 'right' });
    doc.text(formatCurrency(order.total_amount, order.currency), 450, yPosition, { width: 80, align: 'right' });

    doc.moveDown(3);

    // Footer
    doc.fontSize(8).font('Helvetica');
    doc.text('Thank you for your purchase!', { align: 'center' });
    doc.text('This is an automatically generated invoice.', { align: 'center' });

    // Finalize PDF
    doc.end();

    // Wait for PDF to be written
    await new Promise((resolve, reject) => {
      stream.on('finish', resolve);
      stream.on('error', reject);
    });

    // Save invoice record
    const pdfUrl = `/api/invoices/${fileName}`;
    const invoice = await Invoice.create({
      order_id: order.id,
      invoice_number: invoiceNumber,
      pdf_url: pdfUrl,
      pdf_path: filePath,
      total_amount: order.total_amount,
      currency: order.currency,
      status: 'generated',
    });

    return invoice;
  } catch (error) {
    console.error('Error generating invoice:', error);
    throw error;
  }
}

// Serve invoice PDF
export function getInvoicePath(invoiceNumber) {
  const fileName = `${invoiceNumber}.pdf`;
  return path.join(invoicesDir, fileName);
}


