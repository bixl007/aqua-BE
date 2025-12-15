import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Invoice } from '../models/Invoice.js';
import { Order } from '../models/Order.js';
import { authenticate, isAdmin } from '../middleware/auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();
const invoicesDir = path.join(__dirname, '../invoices');

// Serve invoice PDF
router.get('/:invoiceNumber', async (req, res) => {
  try {
    const { invoiceNumber } = req.params;
    const invoice = await Invoice.findByInvoiceNumber(invoiceNumber);

    if (!invoice) {
      return res.status(404).json({
        success: false,
        error: { message: 'Invoice not found' },
      });
    }

    // Check if user has access (customer email or admin)
    const order = await Order.findById(invoice.order_id);
    const customerEmail = req.query.email || req.headers['x-customer-email'];
    const isAuthorized = 
      customerEmail === order.customer_email || 
      (req.user && req.user.isAdmin);

    if (!isAuthorized) {
      return res.status(403).json({
        success: false,
        error: { message: 'Access denied' },
      });
    }

    const filePath = path.join(invoicesDir, `${invoiceNumber}.pdf`);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        success: false,
        error: { message: 'Invoice PDF not found' },
      });
    }

    // Update invoice status to viewed
    await Invoice.updateStatus(invoice.id, 'viewed');

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${invoiceNumber}.pdf"`);
    fs.createReadStream(filePath).pipe(res);
  } catch (error) {
    throw error;
  }
});

// Get invoice by order ID
router.get('/order/:orderId', async (req, res) => {
  try {
    const invoice = await Invoice.findByOrderId(req.params.orderId);

    if (!invoice) {
      return res.status(404).json({
        success: false,
        error: { message: 'Invoice not found for this order' },
      });
    }

    res.json({
      success: true,
      data: invoice,
    });
  } catch (error) {
    throw error;
  }
});

export default router;


