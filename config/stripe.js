import Stripe from 'stripe';
import dotenv from 'dotenv';

dotenv.config();

// Initialize Stripe (only if key is provided)
export let stripe = null;
if (process.env.STRIPE_SECRET_KEY) {
  stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
    apiVersion: '2024-11-20.acacia',
    typescript: true,
  });
} else {
  console.warn('⚠️  STRIPE_SECRET_KEY is not set. Stripe features will be disabled.');
}

// Supported currencies
export const SUPPORTED_CURRENCIES = ['eur', 'usd', 'gbp', 'jpy'];

// Currency configuration
export const CURRENCY_CONFIG = {
  eur: {
    symbol: '€',
    name: 'Euro',
    decimals: 2,
  },
  usd: {
    symbol: '$',
    name: 'US Dollar',
    decimals: 2,
  },
  gbp: {
    symbol: '£',
    name: 'British Pound',
    decimals: 2,
  },
  jpy: {
    symbol: '¥',
    name: 'Japanese Yen',
    decimals: 0, // JPY doesn't use decimal places
  },
};

// Validate currency
export const isValidCurrency = (currency) => {
  return SUPPORTED_CURRENCIES.includes(currency.toLowerCase());
};

// Get currency display info
export const getCurrencyInfo = (currency) => {
  return CURRENCY_CONFIG[currency.toLowerCase()] || CURRENCY_CONFIG.eur;
};

// Convert amount to cents (Stripe uses smallest currency unit)
export const convertToCents = (amount, currency) => {
  const config = CURRENCY_CONFIG[currency.toLowerCase()];
  if (!config) {
    throw new Error(`Unsupported currency: ${currency}`);
  }
  return Math.round(amount * Math.pow(10, config.decimals));
};

// Convert cents to amount
export const convertFromCents = (cents, currency) => {
  const config = CURRENCY_CONFIG[currency.toLowerCase()];
  if (!config) {
    throw new Error(`Unsupported currency: ${currency}`);
  }
  return cents / Math.pow(10, config.decimals);
};

// Format currency for display
export const formatCurrency = (amount, currency) => {
  const config = CURRENCY_CONFIG[currency.toLowerCase()];
  if (!config) {
    return `${amount} ${currency.toUpperCase()}`;
  }
  return `${config.symbol}${amount.toFixed(config.decimals)}`;
};

export default stripe;

