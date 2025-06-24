// import files or packages
const User = require('../models/user');
const Verify = require('../models/verify');
const Resttoken = require('../models/resettoken');

const jwt = require('jsonwebtoken');
const dotenv = require('dotenv');
const { createSendtoken } = require('../middlewares/auth');
const bcrypt = require('bcryptjs');
dotenv.config();
const { generateOtp } = require('../utilis/helper');
const { createTransporter, createMailOptions } = require('../utilis/email');
const { isValidObjectId } = require('mongoose');


// signup
const signup = async (req, res) => {
    const { fullname, phonenum, gender, email, password } = req.body; // get the details of the body from user
    try {
        const user = await User.findOne({ email }); // find user by phonenum 

        if (user) {
            return res.status(400).json({ message: 'User exist cant create', status: false }); // can't have the same with other user
        }

        if (!(email && password)) {
            res.status(400).json({ msg: "Fill all fields", status: false })
        }

        const newUser = new User({ // to create user
            fullname, phonenum, gender, email: email.toLowerCase(), password
        });

        //Create salt and hash
        const salt = await bcrypt.genSalt(10);

        newUser.password = await bcrypt.hash(req.body.password, salt); // to hash the password

        const token = createSendtoken(newUser, res); // this will help with the creation of token

        const otp = generateOtp(); // create a six digits pin
        const verify = new Verify({ // create a verify token
            owner: newUser._id,
            token: otp
        });

        const transporter = createTransporter(); // transporter creation

        const textMessage = `Click the following link to verify your account: ${otp}`; // message to get
        const htmlMessage = `<p>Insert the otp code to verify your account:</p><p>${otp}</p>`; // message to get

        const mailOptions = createMailOptions( // details to be passed 
            newUser.email,
            'Verify Account',
            textMessage,
            htmlMessage
        );

        await transporter.send(mailOptions); // send mail when user is created 
        await verify.save(); // save otp to the databse and delete after an hour
        await newUser.save();// saved in the database
        res.status(201).json({ token, status: true });
    } catch (error) {
        // if there is error
        console.error('Error in signup:', error);
        res.status(500).json({ message: error.message });
    }
};

// Verify User
const verifyuser = async (req, res) => {
    try {
        const { userId, otp } = req.body; // details to get

        // Check for missing or empty userId and otp
        if (!userId || !otp.trim()) {
            return res.status(400).json({ msg: 'Invalid request', status: false });
        }

        // Check if userId is a valid ObjectId
        if (!isValidObjectId(userId)) {
            return res.status(400).json({ msg: 'Invalid Id', status: false });
        }
        const user = await User.findById(userId); // find by user by id
        if (!user) {
            return res.status(404).json({ msg: 'No user found', status: false });
        }

        // Check if the user is already verified
        if (user.isVerified) {
            return res.status(400).json({ msg: 'Account is already verified', status: true });
        }

        // Find the verification token for the user
        const token = await Verify.findOne({
            owner: user._id,
        });

        if (!token) { // if token does not exist
            return res.status(400).json({ msg: 'No verification token found', status: false });
        }

        user.isVerified = true; // will change this to be from false to true
        await Verify.findByIdAndDelete(token._id); // delete the token
        await user.save(); // save the user

        const transporter = createTransporter();

        const textMessage = `Mail has been verified`; // message to be sent 
        const htmlMessage = `<p> Check your mail to access your account</p>`; // message to be sent 

        const mailOptions = createMailOptions( // details to be passed
            user.email,
            'Verify account',
            textMessage,
            htmlMessage
        );

        await transporter.send(mailOptions); // send the mails

        return res.status(200).json({
            success: true,
            msg: 'Account has been verified'
        });

    } catch (error) {
        // Handle errors and return a 500 response
        res.status(500).json({ message: error.message });
        console.log("Error in verify user: ", error.message);
    }
};

// Login
const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!(email && password)) {
            return res.status(400).json({ msg: "All input is required", status: false });
        }

        const user = await User.findOne({ email });

        if (!user) {
            return res.status(400).json({
                message: 'User does not exist',
                status: false
            });
        }

        if (!user.isVerified) {

            const otp = generateOtp();
            const verify = new Verify({
                owner: user._id,
                token: otp,
            });
            const transporter = createTransporter();
            const textMessage = `Click the following link to verify your account: ${otp}`;
            const htmlMessage = `<p>Insert the OTP code to verify your account:</p><p>${otp}</p>`;

            const mailOptions = createMailOptions(
                user.email,
                'Verify Account',
                textMessage,
                htmlMessage
            );

            await transporter.send(mailOptions);
            await verify.save();
            // await sendOTP(user, otp);
            return res.status(401).json({
                msg: 'Please verify your account before logging in. OTP has been sent for verification.',
                status: false
            });
        }

        const isMatch = await bcrypt.compare(password, user.password);

        if (!isMatch) {
            return res.status(401).json({ msg: 'Invalid Credentials', status: false });
        }

        const token = createSendtoken(user, res);

        res.status(200).json({ token, status: true });
    } catch (error) {
        res.status(500).json({ message: error.message });
        console.error("Error in loginUser: ", error.message);
    }
};

// logout
const logout = async (req, res) => {
    try {
        res.cookie("jwt", "", { maxAge: 1 });
        res.status(200).json({ message: 'User logged out' }); // user to logout
    } catch (error) {
        // if there is error
        res.status(500).json({ message: error.message });
        console.log("Error in Logout: ", error.message);
    }
};

// Forgot password
const forgotpassword = async (req, res) => {
    const { email } = req.body;

    try {
        if (!email) {
            return res.status(400).json({ msg: 'Provide a valid email', status: false });
        }

        const user = await User.findOne({ email });

        if (!user) {
            return res.status(400).json({ msg: 'User not found', status: false });
        }

        const token = await Resttoken.findOne({ owner: user._id });

        if (token) {
            return res.json({ msg: 'Your forgot password email has been sent', status: true });
        }

        const otp = await generateOtp();
        const reset = new Resttoken({
            owner: user._id,
            token: otp
        });

        const transporter = createTransporter();
        const textMessage = `This is the link to your forgot password ${otp}`;
        const htmlMessage = `<p>Use the link to access your password</p> ${otp}`;

        const mailOptions = createMailOptions(
            user.email,
            'Forgot Password',
            textMessage,
            htmlMessage
        );

        await transporter.send(mailOptions);
        await reset.save();

        res.status(200).json({ msg: 'Check your email for the reset pin', status: true });

    } catch (error) {
        res.status(500).json({ message: error.message });
        console.log("Error in Forgot Password: ", error.message);
    }
};


// Reset Password
const resetpassword = async (req, res) => {
    try {
        const { userId, otp, password } = req.body;

        if (!userId || !otp || !password) {
            return res.status(400).json({ msg: 'Invalid request. Please provide userId, otp, and password', status: false });
        }

        const user = await User.findById(userId);

        if (!user) {
            return res.status(400).json({ msg: 'Invalid user', status: false });
        }

        const storedToken = await Resttoken.findOne({ owner: user._id, token: otp });

        if (!storedToken) {
            return res.status(400).json({ msg: 'Invalid OTP', status: false });
        }

        const salt = await bcrypt.genSalt(10);
        user.password = await bcrypt.hash(password, salt);
        await user.save();

        await Resttoken.deleteOne({ owner: user._id });

        const transporter = createTransporter();
        const textMessage = `Password has been changed`;
        const htmlMessage = `<p>You changed your password.</p><p>You can now login with your new password</p>`;

        const mailOptions = createMailOptions(
            user.email,
            'Password Changed',
            textMessage,
            htmlMessage
        );

        await transporter.send(mailOptions);

        res.status(200).json({ msg: 'Password changed successfully', status: true });

    } catch (error) {
        res.status(500).json({ message: error.message });
        console.log("Error in Reset Password: ", error.message);
    }
};


module.exports = { signup, verifyuser, login, logout, forgotpassword, resetpassword };