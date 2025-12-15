import { query, getClient } from '../config/database.js';
import { v4 as uuidv4 } from 'uuid';

export class Order {
  // Create order
  static async create(orderData) {
    const client = await getClient();
    
    try {
      await client.query('BEGIN');

      const {
        customer_email,
        customer_name,
        customer_phone,
        shipping_address,
        billing_address,
        currency,
        items,
        total_amount,
        payment_intent_id,
        metadata = {},
      } = orderData;

      // Generate order number
      const orderNumber = `${process.env.INVOICE_PREFIX || 'NAHIARA'}-${Date.now()}-${uuidv4().substring(0, 8).toUpperCase()}`;

      // Insert order
      const orderResult = await client.query(
        `INSERT INTO orders (
          order_number, customer_email, customer_name, customer_phone,
          shipping_address, billing_address, currency, total_amount,
          payment_intent_id, status, metadata
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'pending', $10)
        RETURNING *`,
        [
          orderNumber,
          customer_email,
          customer_name,
          customer_phone,
          JSON.stringify(shipping_address),
          JSON.stringify(billing_address),
          currency,
          total_amount,
          payment_intent_id,
          JSON.stringify(metadata),
        ]
      );

      const order = orderResult.rows[0];

      // Insert order items
      const orderItems = [];
      for (const item of items) {
        const itemResult = await client.query(
          `INSERT INTO order_items (
            order_id, product_id, product_name, product_sku,
            quantity, unit_price, total_price, is_digital
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
          RETURNING *`,
          [
            order.id,
            item.product_id,
            item.product_name,
            item.product_sku,
            item.quantity,
            item.unit_price,
            item.total_price,
            item.is_digital,
          ]
        );
        orderItems.push(itemResult.rows[0]);
      }

      await client.query('COMMIT');
      
      return {
        ...order,
        items: orderItems,
      };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  // Get order by ID
  static async findById(id) {
    const orderResult = await query(
      'SELECT * FROM orders WHERE id = $1',
      [id]
    );

    if (orderResult.rows.length === 0) {
      return null;
    }

    const order = orderResult.rows[0];

    // Get order items
    const itemsResult = await query(
      'SELECT * FROM order_items WHERE order_id = $1',
      [id]
    );

    return {
      ...order,
      shipping_address: typeof order.shipping_address === 'string' 
        ? JSON.parse(order.shipping_address) 
        : order.shipping_address,
      billing_address: typeof order.billing_address === 'string' 
        ? JSON.parse(order.billing_address) 
        : order.billing_address,
      metadata: typeof order.metadata === 'string' 
        ? JSON.parse(order.metadata) 
        : order.metadata,
      items: itemsResult.rows,
    };
  }

  // Get order by order number
  static async findByOrderNumber(orderNumber) {
    const orderResult = await query(
      'SELECT * FROM orders WHERE order_number = $1',
      [orderNumber]
    );

    if (orderResult.rows.length === 0) {
      return null;
    }

    const order = orderResult.rows[0];

    const itemsResult = await query(
      'SELECT * FROM order_items WHERE order_id = $1',
      [order.id]
    );

    return {
      ...order,
      shipping_address: typeof order.shipping_address === 'string' 
        ? JSON.parse(order.shipping_address) 
        : order.shipping_address,
      billing_address: typeof order.billing_address === 'string' 
        ? JSON.parse(order.billing_address) 
        : order.billing_address,
      metadata: typeof order.metadata === 'string' 
        ? JSON.parse(order.metadata) 
        : order.metadata,
      items: itemsResult.rows,
    };
  }

  // Get order by payment intent ID
  static async findByPaymentIntentId(paymentIntentId) {
    const result = await query(
      'SELECT * FROM orders WHERE payment_intent_id = $1',
      [paymentIntentId]
    );
    return result.rows[0];
  }

  // Get orders by customer email
  static async findByCustomerEmail(email) {
    const ordersResult = await query(
      'SELECT * FROM orders WHERE customer_email = $1 ORDER BY created_at DESC',
      [email]
    );

    const orders = ordersResult.rows.map(order => ({
      ...order,
      shipping_address: typeof order.shipping_address === 'string' 
        ? JSON.parse(order.shipping_address) 
        : order.shipping_address,
      billing_address: typeof order.billing_address === 'string' 
        ? JSON.parse(order.billing_address) 
        : order.billing_address,
      metadata: typeof order.metadata === 'string' 
        ? JSON.parse(order.metadata) 
        : order.metadata,
    }));

    return orders;
  }

  // Update order status
  static async updateStatus(id, status, metadata = {}) {
    const result = await query(
      `UPDATE orders 
      SET status = $1, 
          updated_at = NOW(),
          metadata = CASE 
            WHEN $2::jsonb IS NOT NULL THEN metadata || $2::jsonb 
            ELSE metadata 
          END
      WHERE id = $3 
      RETURNING *`,
      [status, JSON.stringify(metadata), id]
    );
    return result.rows[0];
  }

  // Get all orders (for admin)
  static async findAll(limit = 50, offset = 0, filters = {}) {
    let queryText = 'SELECT * FROM orders WHERE 1=1';
    const params = [];
    let paramCount = 1;

    if (filters.status) {
      queryText += ` AND status = $${paramCount}`;
      params.push(filters.status);
      paramCount++;
    }

    if (filters.customer_email) {
      queryText += ` AND customer_email ILIKE $${paramCount}`;
      params.push(`%${filters.customer_email}%`);
      paramCount++;
    }

    if (filters.date_from) {
      queryText += ` AND created_at >= $${paramCount}`;
      params.push(filters.date_from);
      paramCount++;
    }

    if (filters.date_to) {
      queryText += ` AND created_at <= $${paramCount}`;
      params.push(filters.date_to);
      paramCount++;
    }

    queryText += ` ORDER BY created_at DESC LIMIT $${paramCount} OFFSET $${paramCount + 1}`;
    params.push(limit, offset);

    const result = await query(queryText, params);
    
    return result.rows.map(order => ({
      ...order,
      shipping_address: typeof order.shipping_address === 'string' 
        ? JSON.parse(order.shipping_address) 
        : order.shipping_address,
      billing_address: typeof order.billing_address === 'string' 
        ? JSON.parse(order.billing_address) 
        : order.billing_address,
      metadata: typeof order.metadata === 'string' 
        ? JSON.parse(order.metadata) 
        : order.metadata,
    }));
  }

  // Get order statistics
  static async getStatistics(startDate, endDate) {
    const result = await query(
      `SELECT 
        COUNT(*) as total_orders,
        COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_orders,
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_orders,
        COUNT(CASE WHEN status = 'cancelled' THEN 1 END) as cancelled_orders,
        SUM(CASE WHEN status = 'completed' THEN total_amount ELSE 0 END) as total_revenue,
        AVG(CASE WHEN status = 'completed' THEN total_amount ELSE NULL END) as average_order_value
      FROM orders 
      WHERE created_at >= $1 AND created_at <= $2`,
      [startDate, endDate]
    );
    return result.rows[0];
  }
}


