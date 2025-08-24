const express = require('express');
const { getuser, deluser, edituser, alluser, registerUser, promoteUser, bulkCreateUsers } = require('../controllers/userController');
const { auth, restrict } = require('../middlewares/auth');
// const upload = require('../utils/multer');

const router = express.Router();

router.get('/profile/:id', auth, getuser); // get profile by id
router.patch('/update/:id', auth, edituser) // edit user don't know if its put or patch. Abdulqudus: it's PATCH.
router.delete('/delete/:id', auth, deluser); // delete user
router.get('/alluser', auth, restrict('admin'), alluser); //view all users
router.post('/register', registerUser); //register user
router.put('/promote/:id', auth, restrict('admin'), promoteUser); // Promote user
router.post('/bulk', auth, bulkCreateUsers);

// router.post('/', upload.single("image"), uploadImage); // upload image

module.exports = router;