const { createSendtoken } = require('../middlewares/auth');
const User = require('../models/user');
// const upload = require('../utilis/multer');
// const cloudinary = require('../utilis/helper').cloudinary;

// Get user profile
const getuser = async (req, res) => {
    const userId = req.params.id; // get the id of the user
    try {
        const user = await User.findById(userId).select('-password'); // find user by id
        if (!user) { // if no user
            return res.status(400).json({ message: "User not found", status: false });
        }
        // const token = createSendtoken(user, res); // passed the token
        //console.log(token);
        res.status(200).json({ status: true, user });
    } catch (error) {
        res.status(500).json({ message: error.message });
        console.log('Error in get user profile', message.error)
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
    const { fullname, password, phonenum } = req.body; // update the following fields
    const userId = req.user._id; // get the id of the user
    try {
        let user = await User.findById(userId) // find user by id
        if (!user) return res.status(400).json({ message: "No User", status: false }); // no user found

        // if (req.params.id !== userId.toString()) return res.status(400).json({ message: "Cannot update other user", status: false }); // only user with the same token

        // to edit user 
        user.fullname = fullname || user.fullname;
        user.phonenum = phonenum || user.phonenum;

        // if password is changed it will changed and hashed
        if (password) {
            const salt = await bcrypt.genSalt(10);
            const hashedpassword = await bcrypt.hash(password, salt);
            user.password = hashedpassword;
        }

        user = await user.save(); // save in the database
        res.status(200).json({ message: 'Profile Update', status: true }) // profile updated and will print the output
    } catch (error) {
        // if there is error
        res.status(500).json({ message: error.message })
        console.log('Error in update user', error.message);
    }
};

// delete profile
const deluser = async (req, res) => {
    try {

        const user = await User.findById(req.params.id); // find by user by id

        if (!user) return res.status(404).json({ message: 'User not found', status: false }); // no user

        // if (user._id.toString() !== req.user._id.toString()) {
        //     return res.status(401).json({ message: 'You are not authorized delete this user', status: false }); // only user with the same token can delete
        // }
        await User.findByIdAndDelete(req.params.id); // find by user id and delete 

        res.status(200).json({ message: 'You deleted your account', status: true }) // will delete account
    } catch (error) {
        // if there is error
        res.status(500).json({ message: error.message })
        console.log('Error in delete user', error.message);
    }
};

//admin get all user
const alluser = async (req, res) => {
    try {
        const getuser = req.userId
        const user = await User.find({ _id: { $ne: getuser }, role: { $nin: ['admin'] } });
        if (!user) {
            return res.status(404).json({ status: false, message: 'No user parcel found' });
        }
        res.status(200).json({ status: true, message: 'All users has been found', user })
    } catch (error) {
        res.status(500).json({ message: error.message });
        console.log("Error in all user admin: ", error.message);
    }
};

module.exports = { getuser, deluser, edituser, alluser };