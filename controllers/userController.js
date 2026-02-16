// controllers/userController.js
const bcrypt = require('bcryptjs');
const { createSendToken } = require('../middlewares/auth');
const User = require('../models/User');

/* ---------- helpers ---------- */

// Accept both phone and phonenum; map FE "customer" -> BE "user"
function normalizeUserBody(b = {}) {
  return {
    fullname: (b.fullname || '').trim(),
    email: (b.email || '').toLowerCase().trim(),
    phone: (b.phone || b.phonenum || '').trim(),
    gender: b.gender || undefined,
    role: b.role === 'customer' ? 'user' : (b.role || 'user'),
    password: b.password || '',
  };
}

/* ---------- controllers ---------- */

/**
 * GET /api/users/me
 * Return the authenticated user (no password)
 */
const me = async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ status: false, message: 'Unauthorized' });
    }
    const u = req.user.toObject ? req.user.toObject() : req.user;
    delete u.password;
    return res.json({ status: true, user: u });
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }
};

/**
 * GET /api/users/profile/:id
 * Admin or self only
 */
const getuser = async (req, res) => {
  const authUser = req.user;
  const targetId = req.params.id;

  try {
    const user = await User.findById(targetId).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'User not found', status: false });
    }

    if (authUser.role !== 'admin' && String(authUser._id) !== String(targetId)) {
      return res.status(403).json({ message: 'Unauthorized to view this profile', status: false });
    }

    res.status(200).json({ status: true, user });
  } catch (error) {
    console.error('Error in getting user profile', error.message);
    res.status(500).json({ message: error.message, status: false });
  }
};

/**
 * PATCH /api/users/update/:id
 * Allowed fields: fullname?, phone?, gender?, password?
 * Admin or self
 */
const edituser = async (req, res) => {
  const { fullname, phone, gender, password } = req.body;
  const targetId = req.params.id;
  const authUserId = req.user._id;
  const isAdmin = req.user.role === 'admin';

  try {
    if (!isAdmin && String(targetId) !== String(authUserId)) {
      return res.status(403).json({ message: 'Unauthorized to update this user', status: false });
    }

    const user = await User.findById(targetId);
    if (!user) {
      return res.status(404).json({ message: 'User not found', status: false });
    }

    if (fullname) user.fullname = fullname;
    if (typeof phone !== 'undefined') user.phone = phone;
    if (typeof gender !== 'undefined') user.gender = gender;

    if (password) {
      const salt = await bcrypt.genSalt(10);
      user.password = await bcrypt.hash(password, salt);
    }

    await user.save();

    const { password: _, ...safe } = user.toObject();
    res.status(200).json({ message: 'User profile updated successfully', status: true, user: safe });
  } catch (error) {
    console.error('Error in updating user:', error.message);
    res.status(500).json({ message: error.message, status: false });
  }
};

/**
 * DELETE /api/users/delete/:id
 * Admin or self
 */
const deluser = async (req, res) => {
  try {
    const targetId = req.params.id;
    const authUserId = req.user._id;

    const user = await User.findById(targetId);
    if (!user) {
      return res.status(404).json({ message: 'User not found', status: false });
    }

    if (req.user.role !== 'admin' && String(targetId) !== String(authUserId)) {
      return res.status(403).json({ message: 'Unauthorized to delete this user', status: false });
    }

    await User.findByIdAndDelete(targetId);
    res.status(200).json({ message: 'User account deleted successfully', status: true });
  } catch (error) {
    console.error('Error in delete user', error.message);
    res.status(500).json({ message: error.message, status: false });
  }
};

/**
 * GET /api/users/alluser (admin)
 * Return non-admin users (exclude self)
 */
const alluser = async (req, res) => {
  try {
    const currentUser = req.user._id;
    const users = await User.find({
      _id: { $ne: currentUser },
      role: { $ne: 'admin' },
    }).select('-password');

    res.status(200).json({
      status: true,
      message: 'Users fetched successfully',
      user: users,
    });
  } catch (error) {
    console.error('Error in all user admin:', error.message);
    res.status(500).json({ message: error.message, status: false });
  }
};

/**
 * POST /api/users/register
 * Accepts { fullname, email, password, phone | phonenum, gender, role? }
 * Maps role 'customer' -> 'user'
 * Returns a token so FE can log user in immediately.
 */
const registerUser = async (req, res) => {
  try {
    const { fullname, email, phone, gender, role, password } = normalizeUserBody(req.body);

    if (!fullname || !email || !phone || !password) {
      return res.status(400).json({
        status: false,
        message: 'fullname, email, phone and password are required',
      });
    }

    const existsEmail = await User.findOne({ email });
    if (existsEmail) {
      return res.status(400).json({ status: false, message: 'Email already exists' });
    }

    const existsPhone = await User.findOne({ phone });
    if (existsPhone) {
      return res.status(400).json({ status: false, message: 'Phone already exists' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashed = await bcrypt.hash(password, salt);

    const newUser = await User.create({
      fullname,
      email,
      phone,
      gender,
      role, // already normalized to 'user' | 'agent' | 'admin'
      password: hashed,
    });

    // issue cookie + return token in JSON (FE expects it)
    const token = createSendToken(newUser, res);

    const { password: _, ...safe } = newUser.toObject();
    return res.status(201).json({
      status: true,
      message: 'User registered successfully',
      token,
      user: safe,
    });
  } catch (error) {
    console.error('registerUser error:', error);
    return res.status(500).json({ status: false, message: error.message });
  }
};

/**
 * PUT /api/users/promote/:id (admin)
 */
const promoteUser = async (req, res) => {
  try {
    const { role } = req.body;
    const validRoles = ['user', 'agent', 'admin'];

    if (!validRoles.includes(role)) {
      return res.status(400).json({ status: false, message: 'Invalid role specified' });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ status: false, message: 'User not found' });
    }

    user.role = role;
    await user.save();

    const { password: _, ...safe } = user.toObject();
    res.status(200).json({ status: true, message: `User promoted to ${role}`, user: safe });
  } catch (error) {
    console.error('Error in promoteUser:', error.message);
    res.status(500).json({ status: false, message: 'Failed to promote user' });
  }
};

/**
 * POST /api/users/bulk (admin)
 * Body: Array of user objects
 * Accepts phone|phonenum + maps role 'customer' -> 'user'
 */
const bulkCreateUsers = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const users = req.body;
    if (!Array.isArray(users)) {
      return res.status(400).json({ success: false, message: 'Payload must be an array' });
    }

    const created = [];
    const failed = [];

    for (const raw of users) {
      try {
        const payload = normalizeUserBody(raw);

        if (!(payload.fullname && payload.email && payload.phone && payload.password)) {
          failed.push({ email: payload.email || 'unknown', reason: 'Missing required fields' });
          continue;
        }

        const existsEmail = await User.findOne({ email: payload.email });
        if (existsEmail) {
          failed.push({ email: payload.email, reason: 'Email already exists' });
          continue;
        }

        const existsPhone = await User.findOne({ phone: payload.phone });
        if (existsPhone) {
          failed.push({ email: payload.email, reason: 'Phone already exists' });
          continue;
        }

        const salt = await bcrypt.genSalt(10);
        payload.password = await bcrypt.hash(payload.password, salt);

        const u = new User(payload);
        await u.save();
        created.push(u.email);
      } catch (err) {
        failed.push({ email: raw?.email || 'unknown', reason: err.message });
      }
    }

    res.status(200).json({
      success: true,
      message: 'Bulk user creation complete',
      createdCount: created.length,
      failedCount: failed.length,
      failed,
    });
  } catch (error) {
    console.error('Error in bulkCreateUsers:', error.message);
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  me,
  getuser,
  deluser,
  edituser,
  alluser,
  registerUser,
  promoteUser,
  bulkCreateUsers,
};