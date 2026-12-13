import { sendSuccess } from '../utils/apiResponse.js';
import { validateLoginInput, validateRegisterInput } from '../validators/auth.validator.js';
import { getCurrentUser, loginUser, registerUser } from '../services/auth.service.js';

export async function registerController(req, res, next) {
  try {
    const input = validateRegisterInput(req.body);
    const result = await registerUser(input);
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
    const result = await loginUser(input);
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
