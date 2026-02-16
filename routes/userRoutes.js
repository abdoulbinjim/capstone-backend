const express = require('express');
const {
  getuser,
  deluser,
  edituser,
  alluser,
  registerUser,
  promoteUser,
  bulkCreateUsers,
  me, // <-- add
} = require('../controllers/userController');
const { auth, restrict } = require('../middlewares/auth');
// const upload = require('../utils/multer');

const router = express.Router();

/**
 * Who am I (used by frontend UserProvider after login/refresh)
 */
router.get('/me', auth, me);

/**
 * Profile & admin ops
 */
router.get('/profile/:id', auth, getuser);               // get profile by id
router.patch('/update/:id', auth, edituser);             // update profile
router.delete('/delete/:id', auth, deluser);             // delete user
router.get('/alluser', auth, restrict('admin'), alluser);// list (non-admin) users for admin
router.post('/register', registerUser);                  // register user
router.put('/promote/:id', auth, restrict('admin'), promoteUser); // promote
router.post('/bulk', auth, bulkCreateUsers);             // bulk create

// router.post('/', upload.single("image"), uploadImage);

module.exports = router;
