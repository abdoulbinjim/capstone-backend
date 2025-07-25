const User = require('../models/User');
const VerifyToken = require('../models/VerifyToken');
const resettoken = require('../models/ResetToken');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { generateOtp } = require('../utils/helper');
const { createTransporter, createMailOptions, debugSend } = require('../utils/email');
const { isValidObjectId } = require('mongoose');

// Sign JWT token
const signToken = (id) => {
    return jwt.sign({ id }, process.env.JWT_SECRET, {
        expiresIn: '3d'
    });
};

// Set cookie and return token
const createSendToken = (user, res) => {
    const token = signToken(user._id);
    res.cookie('jwt', token, {
        httpOnly: true,
        maxAge: 3 * 24 * 60 * 60 * 1000
    });
    return token;
};

// ------------------------
// SIGNUP
const signup = async (req, res) => {
  const { fullname, email, password, phone, gender } = req.body;

  try {
    // Validate input
    if (!fullname || !email || !password) {
      return res.status(400).json({ message: 'Fullname, email and password are required', status: false });
    }

    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({ message: 'User already exists', status: false });
    }

    // Create user instance (but don’t save yet)
    const newUser = new User({
      fullname,
      email: email.toLowerCase(),
      password,
      phone,
      gender
    });

    // Generate OTP
    const otp = generateOtp();
    const verifyToken = new VerifyToken({
      owner: newUser._id,
      token: otp
    });

    // Prepare email
    const text = `Use this code to verify your Capstone Helpdesk account: ${otp}`;
    const html = `<p>Enter the OTP code below to verify your account:</p><h3>${otp}</h3>`;
    const mailOptions = createMailOptions(newUser.email, 'Verify Your Account', text, html);

    // Send OTP email first
    await debugSend(mailOptions);

    // If email sent successfully → save user and token
    await newUser.save();
    await verifyToken.save();

    // Generate JWT and return
    const token = createSendToken(newUser, res);
    return res.status(201).json({ message: 'Signup successful. OTP sent to email.', userId: newUser._id, token, status: true });

  } catch (error) {
    console.error('Signup error:', error?.response?.body || error.message || error);
    return res.status(500).json({ message: 'Signup failed', status: false });
  }
};

// ------------------------
// VERIFY ACCOUNT
const verifyAccount = async (req, res) => {
  const { userId, otp } = req.body;

  try {
    // Validate inputs
    if (!userId || !otp || !otp.trim()) {
      return res.status(400).json({ message: 'User ID and OTP are required', status: false });
    }

    if (!isValidObjectId(userId)) {
      return res.status(400).json({ message: 'Invalid user ID format', status: false });
    }

    // Find user
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found', status: false });
    }

    if (user.isVerified) {
      return res.status(200).json({ message: 'User is already verified', status: true });
    }

    // Look up OTP
    const tokenRecord = await VerifyToken.findOne({ owner: user._id });
    if (!tokenRecord) {
      return res.status(404).json({ message: 'OTP not found or expired', status: false });
    }

    if (tokenRecord.token !== otp) {
      return res.status(400).json({ message: 'Invalid OTP', status: false });
    }

    // Mark user as verified and delete OTP
    user.isVerified = true;
    await user.save();
    await VerifyToken.findByIdAndDelete(tokenRecord._id);

    return res.status(200).json({ message: 'Account verified successfully', status: true });
  } catch (error) {
    console.error('Verify error:', error?.response?.body || error.message || error);
    return res.status(500).json({ message: 'Server error during verification', status: false });
  }
};

// ------------------------
// LOGIN
const login = async (req, res) => {
  const { email, password } = req.body;

  try {
    // Validate input
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required', status: false });
    }

    // Find user
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(404).json({ message: 'User not found', status: false });
    }

    // Check verification
    if (!user.isVerified) {
      return res.status(403).json({ message: 'Please verify your account before logging in', status: false });
    }

    // Check password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid credentials', status: false });
    }

    // Generate and send token
    const token = createSendToken(user, res);

    return res.status(200).json({
      message: 'Login successful',
      token,
      status: true
    });

  } catch (error) {
    console.error('Login error:', error?.message || error);
    return res.status(500).json({ message: 'Login failed due to server error', status: false });
  }
};

// ------------------------
// LOGOUT
const logout = async (req, res) => {
    res.cookie('jwt', '', { maxAge: 1 });
    return res.status(200).json({ status: true, message: "Logged out successfully" });
};

// ------------------------
// FORGOT PASSWORD
const forgotPassword = async (req, res) => {
  const { email } = req.body;

  try {
    if (!email) {
      return res.status(400).json({ message: 'Please provide an email', status: false });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(404).json({ message: 'User not found', status: false });
    }

    // Generate token
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    // Save to VerifyToken (reuse same model)
    const token = new VerifyToken({ owner: user._id, token: otp });
    await token.save();

    // Send email
    const text = `Your password reset OTP is: ${otp}`;
    const html = `<p>Use the OTP below to reset your password:</p><h3>${otp}</h3>`;

    const mailOptions = createMailOptions(user.email, 'Password Reset OTP', text, html);
    await debugSend(mailOptions);

    res.status(200).json({ message: 'OTP sent to email', status: true, userId: user._id });
  } catch (error) {
    console.error('Forgot Password Error:', error.message);
    res.status(500).json({ message: 'Something went wrong', status: false });
  }
};

// ------------------------
// RESET PASSWORD
const resetPassword = async (req, res) => {
  const { userId, otp, newPassword } = req.body;

  try {
    if (!userId || !otp || !newPassword) {
      return res.status(400).json({ message: 'Missing fields', status: false });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found', status: false });
    }

    const validToken = await VerifyToken.findOne({ owner: user._id, token: otp });
    if (!validToken) {
      return res.status(400).json({ message: 'Invalid or expired OTP', status: false });
    }

    // Set new password
    user.password = newPassword;
    await user.save();

    // Remove token
    await VerifyToken.deleteOne({ _id: validToken._id });

    res.status(200).json({ message: 'Password reset successful', status: true });

  } catch (error) {
    console.error('Reset Password Error:', error.message);
    res.status(500).json({ message: 'Failed to reset password', status: false });
  }
};

module.exports = {
    signup,
    login,
    logout,
    verifyAccount,
    forgotPassword,
    resetPassword
};