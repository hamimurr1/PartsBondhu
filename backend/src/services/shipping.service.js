import { pool } from '../config/db.js';

export const SHIPPING_RULES = {
  dhakaBaseFee: 120,
  outsideDhakaFee: 180,
  expressBusFee: 250,
  pickupFee: 0,
  freeShippingThreshold: 10000,
};

export async function getActiveShippingRules() {
  try {
    const [[row]] = await pool.query("SELECT * FROM shipping_configs WHERE id = 'default' LIMIT 1");
    if (row) {
      return {
        dhakaBaseFee: Number(row.dhaka_base_fee),
        outsideDhakaFee: Number(row.outside_dhaka_fee),
        expressBusFee: Number(row.express_bus_fee),
        pickupFee: Number(row.pickup_fee),
        freeShippingThreshold: Number(row.free_shipping_threshold),
        updatedAt: row.updated_at,
      };
    }
  } catch {
    // Fallback cleanly if table unavailable during isolated unit checks
  }
  return SHIPPING_RULES;
}

export function computeFeeWithRules(rules, { city = 'Dhaka', deliveryMethod = 'courier', subtotal = 0 } = {}) {
  if (deliveryMethod === 'pickup') return rules.pickupFee;
  if (Number(subtotal) >= rules.freeShippingThreshold && deliveryMethod === 'courier') {
    return 0;
  }
  if (deliveryMethod === 'express_bus') {
    return rules.expressBusFee;
  }
  const normalizedCity = String(city || '').trim().toLowerCase();
  const isDhaka = !normalizedCity || normalizedCity.includes('dhaka') || normalizedCity.includes('ঢাকা');
  return isDhaka ? rules.dhakaBaseFee : rules.outsideDhakaFee;
}

export function calculateShippingFee(opts = {}) {
  return computeFeeWithRules(SHIPPING_RULES, opts);
}

export async function calculateShippingFeeLive(opts = {}) {
  const rules = await getActiveShippingRules();
  return computeFeeWithRules(rules, opts);
}
