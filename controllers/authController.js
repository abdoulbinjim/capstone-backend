// controllers/authController.js
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const User = require('../models/User');
const { createSendToken } = require('../middlewares/auth');

function makeCode(len = 6) {
  // 6-digit numeric by default
  const n = crypto.randomInt(0, 10 ** len).toString().padStart(len, '0');
  return n;
}

function escapeRegex(str = "") {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// --- SIGNUP ---
exports.signup = async (req, res) => {
  try {
    const { fullname, email, phone, gender, password } = req.body;

    if (!(fullname && email && phone && gender && password)) {
      return res.status(400).json({ status: false, message: 'All fields are required' });
    }

    const emailLower = String(email).toLowerCase();

    const existsEmail = await User.findOne({ email: emailLower });
    if (existsEmail) return res.status(400).json({ status: false, message: 'Email already exists' });

    const existsPhone = await User.findOne({ phone });
    if (existsPhone) return res.status(400).json({ status: false, message: 'Phone already exists' });

    // Create new user (pre-save hook will hash the password)
    const user = await User.create({
      fullname,
      email: emailLower,
      phone,
      gender,
      password, // hashed by pre-save
      role: 'user',
      isVerified: false,
    });

    // Generate & store verification code
    const code = makeCode(6);
    user.verificationCode = code;
    user.verificationExpires = new Date(Date.now() + 15 * 60 * 1000); // 15 min
    await user.save();

    // In dev, log the OTP so you can verify without email:
    console.log('SIGNUP_OTP for', user.email, '=>', code);

    // Frontend will navigate to /verify?email=<email>
    return res.status(201).json({
      status: true,
      message: 'Account created. Check your email for the verification code.',
      email: user.email,
    });
  } catch (err) {
    console.error('SIGNUP_ERR:', err);
    return res.status(500).json({ status: false, message: err.message });
  }
};

// --- RESEND VERIFICATION ---
exports.resendVerification = async (req, res) => {
  try {
    const email = String(req.body.email || '').toLowerCase();
    const user = await User.findOne({ email });
    if (!user) return res.status(404).json({ status: false, message: 'User not found' });
    if (user.isVerified) {
      return res.status(400).json({ status: false, message: 'Account already verified' });
    }

    const code = makeCode(6);
    user.verificationCode = code;
    user.verificationExpires = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();

    console.log('RESEND_OTP for', user.email, '=>', code);
    return res.json({ status: true, message: 'Verification code re-sent' });
  } catch (err) {
    console.error('RESEND_VERIFY_ERR:', err);
    return res.status(500).json({ status: false, message: err.message });
  }
};

// --- VERIFY ACCOUNT ---
exports.verifyAccount = async (req, res) => {
  try {
    const email = String(req.body.email || '').toLowerCase();
    const code = String(req.body.code || '').trim();

    const user = await User.findOne({ email });
    if (!user) return res.status(404).json({ status: false, message: 'User not found' });
    if (user.isVerified) {
      return res.status(400).json({ status: false, message: 'Account already verified' });
    }
    if (!user.verificationCode || !user.verificationExpires) {
      return res.status(400).json({ status: false, message: 'No verification code present' });
    }
    if (Date.now() > new Date(user.verificationExpires).getTime()) {
      return res.status(400).json({ status: false, message: 'Verification code expired' });
    }
    if (user.verificationCode !== code) {
      return res.status(400).json({ status: false, message: 'Invalid code' });
    }

    user.isVerified = true;
    user.verificationCode = null;
    user.verificationExpires = null;
    await user.save();

    // Auto-login after verify (optional)
    const token = createSendToken(user, res);
    const { password: _, ...safe } = user.toObject();
    return res.json({ status: true, message: 'Account verified', token, user: safe });
  } catch (err) {
    console.error('VERIFY_ERR:', err);
    return res.status(500).json({ status: false, message: err.message });
  }
};

// --- LOGIN ---
exports.login = async (req, res) => {
  try {
    const email = String(req.body.email || '').toLowerCase().trim();
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res.status(400).json({ status: false, message: 'Email and password are required' });
    }

    // include password explicitly
    const user = await User.findOne({ email }).select('+password');

    if (!user || !user.password) {
      return res.status(401).json({ status: false, message: 'Invalid credentials' });
    }

    const ok = await user.comparePassword(password);
    if (!ok) {
      return res.status(401).json({ status: false, message: 'Invalid credentials' });
    }

    if (!user.isVerified) {
      return res.status(403).json({ status: false, message: 'Account not verified. Check your email for the code.' });
    }

    const token = createSendToken(user, res);
    const {
      password: _,
      verificationCode,
      verificationExpires,
      resetPasswordToken,
      resetPasswordExpires,
      ...safe
    } = user.toObject();

    return res.json({ status: true, token, user: safe });
  } catch (err) {
    console.error('LOGIN_ERR:', err);
    return res.status(500).json({ status: false, message: err.message });
  }
};

// --- LOGOUT ---
exports.logout = async (_req, res) => {
  try {
    // clear cookie if you use it
    res.clearCookie('jwt');
    return res.json({ status: true, message: 'Logged out' });
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }
};

// --- FORGOT PASSWORD ---
exports.forgotPassword = async (req, res) => {
  try {
    const rawEmail = req.body?.email;
    const email = String(rawEmail || "").trim();

    if (!email) {
      return res.status(400).json({ status: false, message: "Email is required" });
    }

    // ✅ Case-insensitive exact match (fixes your "User not found" issue)
    const user = await User.findOne({
      email: { $regex: new RegExp(`^${escapeRegex(email)}$`, "i") },
    });

    if (!user) {
      return res.status(404).json({ status: false, message: "User not found" });
    }

    // Generate raw token (send to user), store HASH in DB
    const rawToken = crypto.randomBytes(32).toString("hex");
    const hashedToken = crypto.createHash("sha256").update(rawToken).digest("hex");

    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
    await user.save({ validateBeforeSave: false });

    // DEV: log raw token (so you can use it immediately)
    console.log("RESET_TOKEN for", user.email, "=>", rawToken);

    return res.json({
      status: true,
      message: "Reset token generated. Check your email (or backend terminal in dev).",
    });
  } catch (err) {
    console.error("FORGOT_ERR:", err);
    return res.status(500).json({ status: false, message: err.message });
  }
};

// --- RESET PASSWORD ---
exports.resetPassword = async (req, res) => {
  try {
    const token = String(req.body?.token || "").trim();
    const password = String(req.body?.password || "").trim();

    if (!token || !password) {
      return res
        .status(400)
        .json({ status: false, message: "Token and new password are required" });
    }

    // Hash token to compare with DB
    const hashedToken = crypto.createHash("sha256").update(token).digest("hex");

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({ status: false, message: "Invalid or expired token" });
    }

    // ✅ Hash password here (don’t rely on hooks)
    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(password, salt);

    user.resetPasswordToken = null;
    user.resetPasswordExpires = null;

    await user.save({ validateBeforeSave: false });

    return res.json({ status: true, message: "Password updated successfully" });
  } catch (err) {
    console.error("RESET_ERR:", err);
    return res.status(500).json({ status: false, message: err.message });
  }
};