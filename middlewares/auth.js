// middlewares/auth.js
const jwt = require('jsonwebtoken');
const dotenv = require('dotenv');
const User = require('../models/User');
dotenv.config();

/** Sign a JWT for a user id */
const signToken = (id) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET not set');
  return jwt.sign({ id }, secret, {
    expiresIn: process.env.JWT_EXPIRES_IN || '3d',
  });
};

/** Create a token, set as httpOnly cookie, also return it */
const createSendToken = (user, res) => {
  const token = signToken(user._id);

  const isProd = process.env.NODE_ENV === 'production';
  const cookieOptions = {
    expires: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000), // 3 days
    httpOnly: true,
    secure: isProd,                         // HTTPS only in prod
    sameSite: isProd ? 'none' : 'lax',     // 'none' for cross-site on HTTPS
  };

  res.cookie('jwt', token, cookieOptions);
  return token;
};

/** Protect routes: verify token, load user (sans password), ensure verified */
const auth = async (req, res, next) => {
  try {
    const header = req.headers.authorization || req.headers.Authorization || '';
    const bearer = header.startsWith('Bearer ');
    const token = bearer ? header.slice(7) : (req.cookies && req.cookies.jwt ? req.cookies.jwt : null);

    if (!token) {
      return res.status(401).json({ status: false, message: 'Unauthorized. Please login.' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select('-password');
    if (!user) {
      return res.status(401).json({ status: false, message: 'User not found.' });
    }

    if (user.isVerified === false) {
      return res.status(403).json({ status: false, message: 'User not verified.' });
    }

    req.user = user;
    req.token = token;
    next();
  } catch (err) {
    return res.status(401).json({ status: false, message: 'Invalid or expired token.' });
  }
};

/** Restrict access to specific roles (string or array). Admin always allowed. */
const restrict = (...roles) => {
  const allowed = Array.isArray(roles[0]) ? roles[0] : roles;
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ status: false, message: 'Unauthorized.' });
    const role = String(req.user.role || '').toLowerCase();
    if (role === 'admin' || allowed.map((r) => String(r).toLowerCase()).includes(role)) return next();
    return res.status(403).json({ status: false, message: 'Access denied.' });
  };
};

module.exports = { signToken, createSendToken, auth, restrict };