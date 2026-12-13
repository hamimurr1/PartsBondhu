import { AppError } from '../utils/apiResponse.js';

const ALLOWED_REGISTER_ROLES = new Set(['customer', 'merchant', 'individual_seller']);

export function validateRegisterInput(body = {}) {
  const name = String(body.name || '').trim();
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  const phone = body.phone ? String(body.phone).trim() : null;
  const role = String(body.role || 'customer').trim();
  const shopName = body.shopName ? String(body.shopName).trim() : null;
  const location = body.location ? String(body.location).trim() : 'Dhaka, Bangladesh';

  if (name.length < 2) {
    throw new AppError('Full name must be at least 2 characters.', 400, 'VALIDATION_ERROR');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new AppError('Please provide a valid email address.', 400, 'VALIDATION_ERROR');
  }
  if (password.length < 6) {
    throw new AppError('Password must be at least 6 characters long.', 400, 'VALIDATION_ERROR');
  }
  if (!ALLOWED_REGISTER_ROLES.has(role)) {
    throw new AppError('Invalid registration role. Choose customer, merchant, or individual_seller.', 400, 'VALIDATION_ERROR');
  }
  if (role === 'merchant' && shopName && shopName.length < 2) {
    throw new AppError('Shop name must be at least 2 characters.', 400, 'VALIDATION_ERROR');
  }

  return { name, email, password, phone, role, shopName, location };
}

export function validateLoginInput(body = {}) {
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');

  if (!email || !password) {
    throw new AppError('Email and password are required.', 400, 'VALIDATION_ERROR');
  }

  return { email, password };
}
