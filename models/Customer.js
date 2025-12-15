import { query } from '../config/database.js';

export class Customer {
  // Create or update customer
  static async upsert(customerData) {
    const {
      email,
      name,
      phone,
      address,
      gdpr_consent = false,
      marketing_consent = false,
    } = customerData;

    const result = await query(
      `INSERT INTO customers (email, name, phone, address, gdpr_consent, marketing_consent)
      VALUES ($1, $2, $3, $4, $5, $6)
      ON CONFLICT (email) 
      DO UPDATE SET 
        name = EXCLUDED.name,
        phone = EXCLUDED.phone,
        address = EXCLUDED.address,
        gdpr_consent = EXCLUDED.gdpr_consent,
        marketing_consent = EXCLUDED.marketing_consent,
        updated_at = NOW()
      RETURNING *`,
      [
        email,
        name,
        phone,
        JSON.stringify(address),
        gdpr_consent,
        marketing_consent,
      ]
    );
    return result.rows[0];
  }

  // Get customer by email
  static async findByEmail(email) {
    const result = await query(
      'SELECT * FROM customers WHERE email = $1',
      [email]
    );
    
    if (result.rows.length === 0) {
      return null;
    }

    const customer = result.rows[0];
    return {
      ...customer,
      address: typeof customer.address === 'string' 
        ? JSON.parse(customer.address) 
        : customer.address,
    };
  }

  // Get customer by ID
  static async findById(id) {
    const result = await query(
      'SELECT * FROM customers WHERE id = $1',
      [id]
    );
    
    if (result.rows.length === 0) {
      return null;
    }

    const customer = result.rows[0];
    return {
      ...customer,
      address: typeof customer.address === 'string' 
        ? JSON.parse(customer.address) 
        : customer.address,
    };
  }

  // Update GDPR consent
  static async updateGDPRConsent(email, consent) {
    const result = await query(
      `UPDATE customers 
      SET gdpr_consent = $1, updated_at = NOW() 
      WHERE email = $2 
      RETURNING *`,
      [consent, email]
    );
    return result.rows[0];
  }

  // Delete customer data (GDPR right to be forgotten)
  static async delete(email) {
    // Anonymize instead of hard delete for order history
    const result = await query(
      `UPDATE customers 
      SET 
        name = 'Deleted User',
        phone = NULL,
        address = NULL,
        email = $1,
        gdpr_consent = false,
        marketing_consent = false,
        deleted_at = NOW()
      WHERE email = $2 
      RETURNING *`,
      [`deleted_${Date.now()}@deleted.local`, email]
    );
    return result.rows[0];
  }

  // Get all customers (for admin)
  static async findAll(limit = 50, offset = 0) {
    const result = await query(
      `SELECT * FROM customers 
      WHERE deleted_at IS NULL 
      ORDER BY created_at DESC 
      LIMIT $1 OFFSET $2`,
      [limit, offset]
    );
    
    return result.rows.map(customer => ({
      ...customer,
      address: typeof customer.address === 'string' 
        ? JSON.parse(customer.address) 
        : customer.address,
    }));
  }
}


