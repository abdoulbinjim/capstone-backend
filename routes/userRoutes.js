const express = require('express');
const { getuser, deluser, edituser, alluser } = require('../controllers/userControllers');
// const { auth, restrict } = require('../middlewares/auth');
// const upload = require('../utilis/multer');

const router = express.Router();

router.get('/profile/:id', getuser); // get profile by id
// router.post('/', upload.single("image"), uploadImage); // upload image
router.patch('/update/:id', edituser) // edit user don't know if its put or patch
router.delete('/delete/:id', deluser); // delete user
router.get('/alluser', alluser);


module.exports = router;