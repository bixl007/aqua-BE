import { query } from '../config/database.js';

export class Product {
  // Get all products
  static async findAll() {
    const result = await query(
      `SELECT 
        id, 
        name, 
        description, 
        sku, 
        type, 
        price_eur, 
        price_usd,
        digital_price_eur, 
        digital_price_usd,
        image_url,
        digital_file_url,
        stock_quantity,
        is_digital,
        is_active,
        created_at,
        updated_at
      FROM products 
      WHERE is_active = true 
      ORDER BY created_at DESC`
    );
    return result.rows;
  }

  // Get product by ID
  static async findById(id) {
    const result = await query(
      `SELECT 
        id, 
        name, 
        description, 
        sku, 
        type, 
        price_eur, 
        price_usd,
        digital_price_eur, 
        digital_price_usd,
        image_url,
        digital_file_url,
        stock_quantity,
        is_digital,
        is_active,
        created_at,
        updated_at
      FROM products 
      WHERE id = $1`,
      [id]
    );
    return result.rows[0];
  }

  // Get product by SKU
  static async findBySKU(sku) {
    const result = await query(
      'SELECT * FROM products WHERE sku = $1',
      [sku]
    );
    return result.rows[0];
  }

  // Create product
  static async create(productData) {
    const {
      name,
      description,
      sku,
      type,
      price_eur,
      price_usd,
      digital_price_eur,
      digital_price_usd,
      image_url,
      digital_file_url,
      stock_quantity,
      is_digital,
    } = productData;

    const result = await query(
      `INSERT INTO products (
        name, description, sku, type, price_eur, price_usd,
        digital_price_eur, digital_price_usd, 
        image_url, digital_file_url, stock_quantity, is_digital, is_active
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, true)
      RETURNING *`,
      [
        name,
        description,
        sku,
        type,
        price_eur,
        price_usd,
        digital_price_eur,
        digital_price_usd,
        image_url,
        digital_file_url,
        stock_quantity || 0,
        is_digital || false,
      ]
    );
    return result.rows[0];
  }

  // Update product
  static async update(id, productData) {
    const fields = [];
    const values = [];
    let paramCount = 1;

    Object.keys(productData).forEach((key) => {
      if (productData[key] !== undefined) {
        fields.push(`${key} = $${paramCount}`);
        values.push(productData[key]);
        paramCount++;
      }
    });

    if (fields.length === 0) {
      throw new Error('No fields to update');
    }

    fields.push(`updated_at = NOW()`);
    values.push(id);

    const result = await query(
      `UPDATE products 
      SET ${fields.join(', ')} 
      WHERE id = $${paramCount} 
      RETURNING *`,
      values
    );
    return result.rows[0];
  }

  // Delete product (soft delete)
  static async delete(id) {
    const result = await query(
      'UPDATE products SET is_active = false, updated_at = NOW() WHERE id = $1 RETURNING *',
      [id]
    );
    return result.rows[0];
  }

  // Get price by currency
  static async getPrice(productId, currency, isDigital = false) {
    const product = await this.findById(productId);
    if (!product) {
      throw new Error('Product not found');
    }

    const currencyLower = currency.toLowerCase();
    
    // Only EUR and USD are supported in the database
    // For other currencies, use conversion or fallback to EUR
    if (currencyLower === 'eur') {
      return isDigital ? parseFloat(product.digital_price_eur || product.price_eur) : parseFloat(product.price_eur);
    } else if (currencyLower === 'usd') {
      return isDigital ? parseFloat(product.digital_price_usd || product.price_usd) : parseFloat(product.price_usd);
    } else {
      // Fallback to EUR for unsupported currencies (GBP, JPY, etc.)
      return isDigital ? parseFloat(product.digital_price_eur || product.price_eur) : parseFloat(product.price_eur);
    }
  }

  // Check stock availability
  static async checkStock(productId, quantity) {
    const product = await this.findById(productId);
    if (!product) {
      throw new Error('Product not found');
    }

    if (product.is_digital) {
      return true; // Digital products have unlimited stock
    }

    return product.stock_quantity >= quantity;
  }

  // Update stock
  static async updateStock(productId, quantity) {
    const result = await query(
      `UPDATE products 
      SET stock_quantity = stock_quantity - $1, updated_at = NOW() 
      WHERE id = $2 AND is_digital = false 
      RETURNING *`,
      [quantity, productId]
    );
    return result.rows[0];
  }
}

