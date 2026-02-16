// models/User.js
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  fullname: { type: String, required: [true, 'Fullname is required'] },
  email:    { type: String, required: [true, 'Email is required'], unique: true, lowercase: true },
  password: { type: String, required: [true, 'Password is required'], minlength: [6, 'Password must be at least 6 characters'] },
  phone:    { type: String, required: [true, 'Phone number is required'], unique: true },
  role:     { type: String, enum: ['user', 'agent', 'admin'], default: 'user' },
  gender:   { type: String, enum: ['Male', 'Female'] },
  isVerified: { type: Boolean, default: false },
  verificationCode: { type: String, default: null },
  verificationExpires: { type: Date, default: null },
  resetPasswordToken: { type: String, default: null },
  resetPasswordExpires: { type: Date, default: null },
  profilePicture: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now },
});

userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// 🔒 Guard against missing hash
userSchema.methods.comparePassword = async function(enteredPassword) {
  if (!this.password) return false;          // <- prevents "Illegal arguments: string, undefined"
  return bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
