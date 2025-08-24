const bcrypt = require('bcryptjs');
const { createSendToken } = require('../middlewares/auth');
const User = require('../models/User');
// const upload = require('../utilis/multer');
// const cloudinary = require('../utilis/helper').cloudinary;

// Get user profile
const getuser = async (req, res) => {
    const authUser = req.user;
    const targetId = req.params.id;

    try {
        const user = await User.findById(targetId).select('-password');
        if (!user) return res.status(404).json({ message: "User not found", status: false });

        // Only allow if admin or self
        if (authUser.role !== 'admin' && authUser._id.toString() !== targetId.toString()) {
            return res.status(403).json({ message: "Unauthorized to view this profile", status: false });
        }

        res.status(200).json({ status: true, user });
    } catch (error) {
        res.status(500).json({ message: error.message });
        console.log('Error in getting user profile', error.message);
    }
};

// // upload image
// const uploadImage = async (req, res) => {
//     try {
//         const result = await cloudinary.uploader.upload(req.file.path);
//         res.json({
//             secure_url: result.secure_url,
//             public_id: result.public_id,
//         });
//     } catch (err) {
//         console.log(err);
//         res.status(500).json({ error: 'Internal Server Error' });
//     }
// };

// update profile
const edituser = async (req, res) => {
    const { fullname, password, phonenum } = req.body;
    const targetId = req.params.id;
    const authUserId = req.user._id;
    const isAdmin = req.user.role === 'admin';

    try {
        // Only allow if user is editing their own profile or admin
        if (!isAdmin && targetId !== authUserId.toString()) {
            return res.status(403).json({ message: 'Unauthorized to update this user', status: false });
        }

        let user = await User.findById(targetId);
        if (!user) return res.status(404).json({ message: 'User not found', status: false });

        // Update fields
        user.fullname = fullname || user.fullname;
        user.phonenum = phonenum || user.phonenum;

        if (password) {
            const salt = await bcrypt.genSalt(10);
            user.password = await bcrypt.hash(password, salt);
        }

        await user.save();
        res.status(200).json({ message: 'User profile updated successfully', status: true });

    } catch (error) {
        console.error('Error in updating user:', error.message);
        res.status(500).json({ message: error.message });
    }
};

// delete profile
const deluser = async (req, res) => {
    try {
        const targetId = req.params.id; // the ID in the URL
        const authUserId = req.user._id; // ID of the logged-in user

        const user = await User.findById(targetId);
        if (!user) {
            return res.status(404).json({ message: 'User not found', status: false });
        }

        // Allow deletion if the requester is admin or the user themselves
        if (req.user.role !== 'admin' && targetId !== authUserId.toString()) {
            return res.status(403).json({ message: 'Unauthorized to delete this user', status: false });
        }

        await User.findByIdAndDelete(targetId);
        res.status(200).json({ message: 'User account deleted successfully', status: true });

    } catch (error) {
        res.status(500).json({ message: error.message });
        console.log('Error in delete user', error.message);
    }
};


//admin get all user
const alluser = async (req, res) => {
    try {
        const currentUser = req.user._id;
        const user = await User.find({ _id: { $ne: currentUser }, role: { $ne: 'admin' } });

        if (!user) {
            return res.status(404).json({ status: false, message: 'No users found' });
        }
        res.status(200).json({ status: true, message: 'Users fetched successfully', user })
    } catch (error) {
        res.status(500).json({ message: error.message });
        console.log("Error in all user admin: ", error.message);
    }
};

// TODO: Implement actual user registration logic here.
// UPDATE: This has been done by AJ (8/7/2025)
const registerUser = async (req, res) => {
    const { fullname, phonenum, gender, email, password } = req.body;

    try {
        // Check if user already exists
        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(400).json({ message: 'User already exists', status: false });
        }

        // Validate required fields
        if (!(fullname && phonenum && gender && email && password)) {
            return res.status(400).json({ message: 'All fields are required', status: false });
        }

        // Hash password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // Create new user
        const newUser = await User.create({
            fullname,
            phonenum,
            gender,
            email: email.toLowerCase(),
            password: hashedPassword
        });

        // Generate token and set cookie
        const token = createSendToken(newUser, res);

        res.status(201).json({
            message: 'User registered successfully',
            status: true,
            token,
            userId: newUser._id
        });

    } catch (error) {
        console.error('Error in registerUser:', error.message);
        res.status(500).json({ message: error.message });
    }
};

// Promote user (admin only)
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

        res.status(200).json({ status: true, message: `User promoted to ${role}`, user });
    } catch (error) {
        console.log('Error in promoteUser:', error.message);
        res.status(500).json({ status: false, message: 'Failed to promote user' });
    }
};

//BULK
const bulkCreateUsers = async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Access denied' });
  }

  const users = req.body;
  if (!Array.isArray(users)) {
    return res.status(400).json({ success: false, message: 'Payload must be an array' });
  }

  const created = [];
  const failed = [];

  for (const userData of users) {
    try {
      const existing = await User.findOne({ email: userData.email });
      if (existing) {
        failed.push({ email: userData.email, reason: 'Email already exists' });
        continue;
      }

      const user = new User(userData);
      await user.save();
      created.push(user.email);
    } catch (err) {
      failed.push({ email: userData.email || 'unknown', reason: err.message });
    }
  }

  res.status(200).json({
    success: true,
    message: 'Bulk user creation complete',
    createdCount: created.length,
    failedCount: failed.length,
    failed
  });
};

module.exports = { getuser, deluser, edituser, alluser, registerUser, promoteUser, bulkCreateUsers };