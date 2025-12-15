import { Resend } from 'resend';
import { getInvoicePath } from './invoiceService.js';
import fs from 'fs';

// Initialize Resend (only if API key is provided)
let resend = null;
if (process.env.RESEND_API_KEY) {
  resend = new Resend(process.env.RESEND_API_KEY);
} else {
  console.warn('⚠️  RESEND_API_KEY is not set. Email features will be disabled.');
}

// Email templates
const emailTemplates = {
  // Order Confirmation Email
  orderConfirmation: (order, customerName) => `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Order Confirmation</title>
    </head>
    <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: linear-gradient(135deg, #10b981 0%, #059669 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
        <h1 style="color: white; margin: 0; font-size: 28px;">🌸 Order Confirmed!</h1>
      </div>
      
      <div style="background: #ffffff; padding: 30px; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 10px 10px;">
        <p style="font-size: 16px; margin-bottom: 20px;">Dear ${customerName},</p>
        
        <p style="font-size: 16px; margin-bottom: 20px;">
          Thank you for your order! We're excited to share the beauty of Nahiara's world with you.
        </p>
        
        <div style="background: #f0fdf4; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #10b981;">
          <h2 style="color: #065f46; margin-top: 0; font-size: 20px;">Order Details</h2>
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="padding: 8px 0; color: #6b7280;"><strong>Order Number:</strong></td>
              <td style="padding: 8px 0; text-align: right; color: #111827; font-weight: bold;">${order.order_number}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #6b7280;"><strong>Order Date:</strong></td>
              <td style="padding: 8px 0; text-align: right; color: #111827;">${new Date(order.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #6b7280;"><strong>Total Amount:</strong></td>
              <td style="padding: 8px 0; text-align: right; color: #111827; font-size: 18px; font-weight: bold;">
                ${order.currency === 'eur' ? '€' : '$'}${parseFloat(order.total_amount).toFixed(2)}
              </td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #6b7280;"><strong>Status:</strong></td>
              <td style="padding: 8px 0; text-align: right; color: #059669; font-weight: bold; text-transform: capitalize;">${order.status}</td>
            </tr>
          </table>
        </div>
        
        <div style="margin: 30px 0;">
          <h3 style="color: #065f46; font-size: 18px; margin-bottom: 15px;">What's Next?</h3>
          <ul style="padding-left: 20px; color: #4b5563;">
            <li style="margin-bottom: 10px;">Your payment is being processed</li>
            <li style="margin-bottom: 10px;">You'll receive an invoice via email shortly</li>
            ${order.items.some(item => !item.is_digital) ? '<li style="margin-bottom: 10px;">Physical items will be shipped within 3-5 business days</li>' : ''}
            ${order.items.some(item => item.is_digital) ? '<li style="margin-bottom: 10px;">Digital items will be available for download after payment confirmation</li>' : ''}
          </ul>
        </div>
        
        <div style="background: #fef3c7; padding: 15px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #f59e0b;">
          <p style="margin: 0; color: #92400e; font-size: 14px;">
            <strong>📧 Questions?</strong> Contact us at ${process.env.COMPANY_EMAIL || 'partnerships@asociacionnahiara.org'}
          </p>
        </div>
        
        <p style="font-size: 14px; color: #6b7280; margin-top: 30px; text-align: center;">
          With gratitude,<br>
          <strong style="color: #065f46;">International Association for the Defense of Flowers<br>Proveneya & Nahiara</strong>
        </p>
      </div>
    </body>
    </html>
  `,

  // Invoice Email
  invoiceEmail: (order, invoice, customerName) => `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Your Invoice</title>
    </head>
    <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: linear-gradient(135deg, #10b981 0%, #059669 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
        <h1 style="color: white; margin: 0; font-size: 28px;">📄 Your Invoice</h1>
      </div>
      
      <div style="background: #ffffff; padding: 30px; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 10px 10px;">
        <p style="font-size: 16px; margin-bottom: 20px;">Dear ${customerName},</p>
        
        <p style="font-size: 16px; margin-bottom: 20px;">
          Thank you for your purchase! Please find your invoice attached to this email.
        </p>
        
        <div style="background: #f0fdf4; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #10b981;">
          <h2 style="color: #065f46; margin-top: 0; font-size: 20px;">Invoice Information</h2>
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="padding: 8px 0; color: #6b7280;"><strong>Invoice Number:</strong></td>
              <td style="padding: 8px 0; text-align: right; color: #111827; font-weight: bold;">${invoice.invoice_number}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #6b7280;"><strong>Order Number:</strong></td>
              <td style="padding: 8px 0; text-align: right; color: #111827;">${order.order_number}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #6b7280;"><strong>Total Amount:</strong></td>
              <td style="padding: 8px 0; text-align: right; color: #111827; font-size: 18px; font-weight: bold;">
                ${order.currency === 'eur' ? '€' : '$'}${parseFloat(order.total_amount).toFixed(2)}
              </td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #6b7280;"><strong>Date:</strong></td>
              <td style="padding: 8px 0; text-align: right; color: #111827;">${new Date(invoice.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</td>
            </tr>
          </table>
        </div>
        
        <div style="background: #eff6ff; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #3b82f6; text-align: center;">
          <p style="margin: 0 0 15px 0; color: #1e40af; font-weight: bold;">📎 Invoice PDF Attached</p>
          <p style="margin: 0; color: #1e3a8a; font-size: 14px;">
            Your invoice is attached as a PDF file. Please keep this for your records.
          </p>
        </div>
        
        <div style="margin: 30px 0;">
          <h3 style="color: #065f46; font-size: 18px; margin-bottom: 15px;">Order Items</h3>
          <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
            <thead>
              <tr style="background: #f9fafb; border-bottom: 2px solid #e5e7eb;">
                <th style="padding: 12px; text-align: left; color: #374151; font-weight: bold;">Item</th>
                <th style="padding: 12px; text-align: right; color: #374151; font-weight: bold;">Quantity</th>
                <th style="padding: 12px; text-align: right; color: #374151; font-weight: bold;">Price</th>
              </tr>
            </thead>
            <tbody>
              ${order.items.map(item => `
                <tr style="border-bottom: 1px solid #e5e7eb;">
                  <td style="padding: 12px; color: #111827;">
                    ${item.product_name}
                    ${item.is_digital ? '<span style="color: #059669; font-size: 12px; margin-left: 8px;">(Digital)</span>' : ''}
                  </td>
                  <td style="padding: 12px; text-align: right; color: #6b7280;">${item.quantity}</td>
                  <td style="padding: 12px; text-align: right; color: #111827; font-weight: bold;">
                    ${order.currency === 'eur' ? '€' : '$'}${parseFloat(item.total_price).toFixed(2)}
                  </td>
                </tr>
              `).join('')}
            </tbody>
            <tfoot>
              <tr style="background: #f9fafb; border-top: 2px solid #e5e7eb;">
                <td colspan="2" style="padding: 12px; text-align: right; color: #374151; font-weight: bold;">Total:</td>
                <td style="padding: 12px; text-align: right; color: #111827; font-size: 18px; font-weight: bold;">
                  ${order.currency === 'eur' ? '€' : '$'}${parseFloat(order.total_amount).toFixed(2)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
        
        <div style="background: #fef3c7; padding: 15px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #f59e0b;">
          <p style="margin: 0; color: #92400e; font-size: 14px;">
            <strong>💡 Need Help?</strong> Contact us at ${process.env.COMPANY_EMAIL || 'partnerships@asociacionnahiara.org'}
          </p>
        </div>
        
        <p style="font-size: 14px; color: #6b7280; margin-top: 30px; text-align: center;">
          With gratitude,<br>
          <strong style="color: #065f46;">International Association for the Defense of Flowers<br>Proveneya & Nahiara</strong>
        </p>
      </div>
    </body>
    </html>
  `,

  // Order Status Update Email
  orderStatusUpdate: (order, customerName, status, message = '') => {
    const statusMessages = {
      processing: 'Your order is being processed and prepared for shipment.',
      completed: 'Your order has been completed!',
      shipped: 'Great news! Your order has been shipped.',
      cancelled: 'Your order has been cancelled.',
      refunded: 'Your order has been refunded.',
    };

    const statusColors = {
      processing: { bg: '#dbeafe', border: '#3b82f6', text: '#1e40af' },
      completed: { bg: '#d1fae5', border: '#10b981', text: '#065f46' },
      shipped: { bg: '#dbeafe', border: '#3b82f6', text: '#1e40af' },
      cancelled: { bg: '#fee2e2', border: '#ef4444', text: '#991b1b' },
      refunded: { bg: '#fef3c7', border: '#f59e0b', text: '#92400e' },
    };

    const statusConfig = statusColors[status] || statusColors.processing;
    const statusMessage = message || statusMessages[status] || 'Your order status has been updated.';

    return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Order Status Update</title>
    </head>
    <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: linear-gradient(135deg, #10b981 0%, #059669 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
        <h1 style="color: white; margin: 0; font-size: 28px;">📦 Order Update</h1>
      </div>
      
      <div style="background: #ffffff; padding: 30px; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 10px 10px;">
        <p style="font-size: 16px; margin-bottom: 20px;">Dear ${customerName},</p>
        
        <p style="font-size: 16px; margin-bottom: 20px;">
          We wanted to update you on the status of your order.
        </p>
        
        <div style="background: ${statusConfig.bg}; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid ${statusConfig.border};">
          <h2 style="color: ${statusConfig.text}; margin-top: 0; font-size: 20px; text-transform: capitalize;">
            Order Status: ${status}
          </h2>
          <p style="color: ${statusConfig.text}; margin: 10px 0 0 0;">
            ${statusMessage}
          </p>
        </div>
        
        <div style="background: #f0fdf4; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #10b981;">
          <h3 style="color: #065f46; margin-top: 0; font-size: 18px;">Order Information</h3>
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="padding: 8px 0; color: #6b7280;"><strong>Order Number:</strong></td>
              <td style="padding: 8px 0; text-align: right; color: #111827; font-weight: bold;">${order.order_number}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #6b7280;"><strong>Order Date:</strong></td>
              <td style="padding: 8px 0; text-align: right; color: #111827;">${new Date(order.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #6b7280;"><strong>Total Amount:</strong></td>
              <td style="padding: 8px 0; text-align: right; color: #111827; font-weight: bold;">
                ${order.currency === 'eur' ? '€' : '$'}${parseFloat(order.total_amount).toFixed(2)}
              </td>
            </tr>
          </table>
        </div>
        
        ${status === 'shipped' ? `
        <div style="background: #eff6ff; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #3b82f6;">
          <h3 style="color: #1e40af; margin-top: 0; font-size: 18px;">🚚 Shipping Information</h3>
          <p style="color: #1e3a8a; margin: 10px 0;">
            Your order is on its way! You'll receive a tracking number soon if available.
          </p>
          ${order.shipping_address ? `
          <p style="color: #1e3a8a; margin: 10px 0 0 0; font-size: 14px;">
            <strong>Shipping to:</strong><br>
            ${order.shipping_address.street}<br>
            ${order.shipping_address.city}, ${order.shipping_address.postal_code}<br>
            ${order.shipping_address.country}
          </p>
          ` : ''}
        </div>
        ` : ''}
        
        <div style="background: #fef3c7; padding: 15px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #f59e0b;">
          <p style="margin: 0; color: #92400e; font-size: 14px;">
            <strong>📧 Questions?</strong> Contact us at ${process.env.COMPANY_EMAIL || 'partnerships@asociacionnahiara.org'}
          </p>
        </div>
        
        <p style="font-size: 14px; color: #6b7280; margin-top: 30px; text-align: center;">
          With gratitude,<br>
          <strong style="color: #065f46;">International Association for the Defense of Flowers<br>Proveneya & Nahiara</strong>
        </p>
      </div>
    </body>
    </html>
    `;
  },
};

// Send order confirmation email
export async function sendOrderConfirmation(customerEmail, order) {
  try {
    if (!process.env.RESEND_API_KEY) {
      console.log('Resend API key not configured, skipping email');
      return;
    }

    const customerName = order.customer_name || 'Valued Customer';
    const html = emailTemplates.orderConfirmation(order, customerName);

    const { data, error } = await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL || 'orders@asociacionnahiara.org',
      to: customerEmail,
      subject: `Order Confirmation - ${order.order_number}`,
      html: html,
    });

    if (error) {
      console.error('Error sending order confirmation email:', error);
      throw error;
    }

    console.log(`Order confirmation email sent: ${data?.id}`);
    return data;
  } catch (error) {
    console.error('Error sending order confirmation email:', error);
    throw error;
  }
}

// Send invoice email
export async function sendInvoiceEmail(customerEmail, invoice, order) {
  try {
    if (!process.env.RESEND_API_KEY) {
      console.log('Resend API key not configured, skipping email');
      return;
    }

    const invoicePath = getInvoicePath(invoice.invoice_number);
    
    if (!fs.existsSync(invoicePath)) {
      console.error(`Invoice file not found: ${invoicePath}`);
      return;
    }

    const customerName = order.customer_name || 'Valued Customer';
    const html = emailTemplates.invoiceEmail(order, invoice, customerName);

    // Read invoice PDF
    const invoiceBuffer = fs.readFileSync(invoicePath);

    const { data, error } = await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL || 'orders@asociacionnahiara.org',
      to: customerEmail,
      subject: `Invoice ${invoice.invoice_number} - Order ${order.order_number}`,
      html: html,
      attachments: [
        {
          filename: `${invoice.invoice_number}.pdf`,
          content: invoiceBuffer,
        },
      ],
    });

    if (error) {
      console.error('Error sending invoice email:', error);
      throw error;
    }

    console.log(`Invoice email sent: ${data?.id}`);
    return data;
  } catch (error) {
    console.error('Error sending invoice email:', error);
    throw error;
  }
}

// Send order status update email
export async function sendOrderStatusUpdate(customerEmail, order, status, message = '') {
  try {
    if (!process.env.RESEND_API_KEY) {
      console.log('Resend API key not configured, skipping email');
      return;
    }

    const customerName = order.customer_name || 'Valued Customer';
    const html = emailTemplates.orderStatusUpdate(order, customerName, status, message);

    const { data, error } = await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL || 'orders@asociacionnahiara.org',
      to: customerEmail,
      subject: `Order ${order.order_number} - Status Update`,
      html: html,
    });

    if (error) {
      console.error('Error sending order status update email:', error);
      throw error;
    }

    console.log(`Order status update email sent: ${data?.id}`);
    return data;
  } catch (error) {
    console.error('Error sending order status update email:', error);
    throw error;
  }
}
