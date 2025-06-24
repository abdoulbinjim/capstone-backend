//import packages
const express = require('express');
const dotenv = require('dotenv');
const db = require('./config/db');
const cookieParser = require('cookie-parser');

const app = express();
dotenv.config(); // access to file .env
db(); // db connection

const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const ticketRoutes = require('./routes/ticketRoutes');

// Middlewares
app.use(express.static('files'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/user', userRoutes);
app.use('/api/user', ticketRoutes);

const port = process.env.PORT || 5000; // will only run 5000

let server;

if (process.env.NODE_ENV !== 'test') {
    server = app.listen(port, () => console.log(`Server is running at ${port}`)); // to start the file
}

module.exports = app;