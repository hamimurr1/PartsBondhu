import { AppError } from '../utils/apiResponse.js';
import { validateBangladeshiPhone } from '../utils/phoneValidation.js';

const ALLOWED_REGISTER_ROLES = new Set([
  'customer',
  'merchant',
  'individual_seller',
  'garage_owner',
  'mechanic',
]);
const RESTRICTED_ROLES = new Set(['admin', 'super_admin']);

export function validateRegisterInput(body = {}) {
  const name = String(body.name || '').trim();
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  const confirmPassword = body.confirmPassword !== undefined ? String(body.confirmPassword) : null;
  const rawPhone = body.phone !== undefined && body.phone !== null ? String(body.phone).trim() : '';
  let phone = null;
  let normalizedPhone = null;
  const role = String(body.role || 'customer').trim().toLowerCase();
  const shopName = body.shopName ? String(body.shopName).trim() : null;
  const location = body.location ? String(body.location).trim() : 'Dhaka, Bangladesh';
  const address = body.address ? String(body.address).trim() : null;

  if (RESTRICTED_ROLES.has(role)) {
    throw new AppError(
      'Admin and Super Admin accounts cannot be created via public registration.',
      403,
      'ROLE_REGISTRATION_FORBIDDEN'
    );
  }
  if (!ALLOWED_REGISTER_ROLES.has(role)) {
    throw new AppError(
      'Invalid registration role. Choose customer, merchant, individual_seller, garage_owner, or mechanic.',
      400,
      'VALIDATION_ERROR'
    );
  }
  if (name.length < 2 || name.length > 120) {
    throw new AppError('Full name must be between 2 and 120 characters.', 400, 'VALIDATION_ERROR');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new AppError('Please provide a valid email address.', 400, 'VALIDATION_ERROR');
  }
  if (rawPhone) {
    const phoneCheck = validateBangladeshiPhone(rawPhone);
    if (!phoneCheck.valid) {
      throw new AppError(phoneCheck.error, 400, 'INVALID_PHONE_NUMBER');
    }
    phone = phoneCheck.e164;
    normalizedPhone = phoneCheck.canonical;
  }
  if (password.length < 6 || password.length > 128) {
    throw new AppError('Password must be between 6 and 128 characters long.', 400, 'VALIDATION_ERROR');
  }
  if (confirmPassword !== null && confirmPassword !== password) {
    throw new AppError('Password and confirm password do not match.', 400, 'PASSWORD_MISMATCH');
  }
  if (role === 'merchant' && shopName && shopName.length < 2) {
    throw new AppError('Shop name must be at least 2 characters.', 400, 'VALIDATION_ERROR');
  }

  return { name, email, password, phone, normalizedPhone, role, shopName, location, address };
}

export function validateLoginInput(body = {}) {
  const identifier = String(body.identifier || body.email || body.phone || '').trim();
  const password = String(body.password || '');

  if (!identifier || !password) {
    throw new AppError('Email or phone number and password are required.', 400, 'VALIDATION_ERROR');
  }

  return { identifier, password };
}

export function validateForgotPasswordInput(body = {}) {
  const identifier = String(body.identifier || body.email || body.phone || '').trim();
  if (!identifier) {
    throw new AppError('Please enter your registered email address or phone number.', 400, 'VALIDATION_ERROR');
  }
  return { identifier };
}

export function validateResetPasswordInput(body = {}) {
  const token = String(body.token || '').trim();
  const newPassword = String(body.newPassword || body.password || '');
  const confirmPassword = body.confirmPassword !== undefined ? String(body.confirmPassword) : null;

  if (!token || token.length < 16) {
    throw new AppError('A valid password reset token is required.', 400, 'VALIDATION_ERROR');
  }
  if (newPassword.length < 6 || newPassword.length > 128) {
    throw new AppError('New password must be between 6 and 128 characters.', 400, 'VALIDATION_ERROR');
  }
  if (confirmPassword !== null && confirmPassword !== newPassword) {
    throw new AppError('New password and confirmation do not match.', 400, 'PASSWORD_MISMATCH');
  }
  return { token, newPassword };
}

export function validateChangePasswordInput(body = {}) {
  const currentPassword = String(body.currentPassword || '');
  const newPassword = String(body.newPassword || '');
  const confirmPassword = body.confirmPassword !== undefined ? String(body.confirmPassword) : null;

  if (!currentPassword || !newPassword) {
    throw new AppError('Current password and new password are required.', 400, 'VALIDATION_ERROR');
  }
  if (newPassword.length < 6 || newPassword.length > 128) {
    throw new AppError('New password must be between 6 and 128 characters.', 400, 'VALIDATION_ERROR');
  }
  if (newPassword === currentPassword) {
    throw new AppError('New password must differ from your current password.', 400, 'VALIDATION_ERROR');
  }
  if (confirmPassword !== null && confirmPassword !== newPassword) {
    throw new AppError('New password and confirmation do not match.', 400, 'PASSWORD_MISMATCH');
  }
  return { currentPassword, newPassword };
}
