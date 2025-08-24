const User = require('../models/User');

exports.uploadProfilePicture = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file uploaded' });
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { profilePicture: `/uploads/${req.file.filename}` },
      { new: true }
    );

    res.status(200).json({
      success: true,
      message: 'Profile picture updated',
      data: user
    });
  } catch (err) {
    console.error('Error uploading profile picture:', err.message);
    res.status(500).json({ success: false, message: 'Upload failed' });
  }
};