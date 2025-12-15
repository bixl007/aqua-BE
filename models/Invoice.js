import { query } from '../config/database.js';
import { v4 as uuidv4 } from 'uuid';

export class Invoice {
  // Create invoice
  static async create(invoiceData) {
    const {
      order_id,
      invoice_number,
      pdf_url,
      pdf_path,
      total_amount,
      currency,
      status = 'generated',
    } = invoiceData;

    const result = await query(
      `INSERT INTO invoices (
        order_id, invoice_number, pdf_url, pdf_path,
        total_amount, currency, status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *`,
      [
        order_id,
        invoice_number,
        pdf_url,
        pdf_path,
        total_amount,
        currency,
        status,
      ]
    );
    return result.rows[0];
  }

  // Get invoice by ID
  static async findById(id) {
    const result = await query(
      'SELECT * FROM invoices WHERE id = $1',
      [id]
    );
    return result.rows[0];
  }

  // Get invoice by order ID
  static async findByOrderId(orderId) {
    const result = await query(
      'SELECT * FROM invoices WHERE order_id = $1 ORDER BY created_at DESC LIMIT 1',
      [orderId]
    );
    return result.rows[0];
  }

  // Get invoice by invoice number
  static async findByInvoiceNumber(invoiceNumber) {
    const result = await query(
      'SELECT * FROM invoices WHERE invoice_number = $1',
      [invoiceNumber]
    );
    return result.rows[0];
  }

  // Update invoice status
  static async updateStatus(id, status) {
    const result = await query(
      `UPDATE invoices 
      SET status = $1, updated_at = NOW() 
      WHERE id = $2 
      RETURNING *`,
      [status, id]
    );
    return result.rows[0];
  }

  // Generate invoice number
  static generateInvoiceNumber() {
    const prefix = process.env.INVOICE_PREFIX || 'NAHIARA';
    const timestamp = Date.now();
    const random = uuidv4().substring(0, 8).toUpperCase();
    return `${prefix}-INV-${timestamp}-${random}`;
  }
}


