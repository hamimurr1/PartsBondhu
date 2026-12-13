import bcrypt from 'bcryptjs';
import { AppError } from '../utils/apiResponse.js';
import { signAccessToken } from '../utils/jwt.js';
import { createUserWithRole, findUserByEmail, findUserById, sanitizeUser } from '../models/user.model.js';

export async function registerUser({ name, email, password, phone, role, shopName, location }) {
  const existing = await findUserByEmail(email);
  if (existing) {
    throw new AppError('An account with this email already exists.', 409, 'EMAIL_EXISTS');
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const id = `user-${Date.now()}`;
  const user = await createUserWithRole({
    id,
    name,
    email,
    phone,
    passwordHash,
    role,
    location,
    shopName,
  });

  const token = signAccessToken({ id: user.id, email: user.email, role: user.role });
  return { user, token };
}

export async function loginUser({ email, password }) {
  const userRow = await findUserByEmail(email);
  if (!userRow) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  if (!userRow.is_active) {
    throw new AppError('This account is deactivated.', 403, 'ACCOUNT_INACTIVE');
  }

  const passwordMatches = await bcrypt.compare(password, userRow.password_hash);
  if (!passwordMatches) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  const user = sanitizeUser(userRow);
  const token = signAccessToken({ id: user.id, email: user.email, role: user.role });
  return { user, token };
}

export async function getCurrentUser(userId) {
  const user = await findUserById(userId);
  if (!user) {
    throw new AppError('User account not found.', 404, 'USER_NOT_FOUND');
  }
  return user;
}
