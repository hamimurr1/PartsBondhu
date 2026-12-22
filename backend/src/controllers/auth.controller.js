import { sendSuccess } from '../utils/apiResponse.js';
import { extractClientIp } from '../services/audit.service.js';
import {
  validateChangePasswordInput,
  validateForgotPasswordInput,
  validateLoginInput,
  validateRegisterInput,
  validateResetPasswordInput,
} from '../validators/auth.validator.js';
import {
  changePasswordForUser,
  getCurrentUser,
  loginUser,
  registerUser,
  requestPasswordReset,
  resetPasswordWithToken,
} from '../services/auth.service.js';

export async function registerController(req, res, next) {
  try {
    const input = validateRegisterInput(req.body);
    const result = await registerUser(input, {
      avatarFile: req.file || null,
      ipAddress: extractClientIp(req),
    });
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Account created successfully.',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

export async function loginController(req, res, next) {
  try {
    const input = validateLoginInput(req.body);
    const result = await loginUser(input, { ipAddress: extractClientIp(req) });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Signed in successfully.',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

export async function logoutController(_req, res) {
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Logged out cleanly. Discard access token on client.',
    data: { loggedOut: true },
  });
}

export async function meController(req, res, next) {
  try {
    const user = await getCurrentUser(req.user.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Authenticated user profile',
      data: { user },
    });
  } catch (err) {
    return next(err);
  }
}

export async function forgotPasswordController(req, res, next) {
  try {
    const input = validateForgotPasswordInput(req.body);
    const data = await requestPasswordReset(input, { ipAddress: extractClientIp(req) });
    return sendSuccess(res, {
      statusCode: 200,
      message: data.message,
      data,
    });
  } catch (err) {
    return next(err);
  }
}

export async function resetPasswordController(req, res, next) {
  try {
    const input = validateResetPasswordInput(req.body);
    const data = await resetPasswordWithToken(input, { ipAddress: extractClientIp(req) });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Password reset successfully. You can now sign in with your new password.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

export async function changePasswordController(req, res, next) {
  try {
    const input = validateChangePasswordInput(req.body);
    const data = await changePasswordForUser(req.user.id, input, { ipAddress: extractClientIp(req) });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Password changed successfully.',
      data,
    });
  } catch (err) {
    return next(err);
  }
}
