const dotenv = require('dotenv');
dotenv.config();

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = require('./app');
const connectDB = require('./config/db');
const dailySummaryJob = require('./jobs/dailySummary');

// Create server and attach socket.io
const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: '*', // Or replace with frontend URL
        methods: ['GET', 'POST']
    }
});

// Socket logic
require('./socket/chatSocket')(io);

// Connect DB and start server
connectDB().then(() => {
    const PORT = process.env.PORT || 5000;
    server.listen(PORT, () => {
        console.log(`Server is running on port ${PORT}`);
        dailySummaryJob.start();
    });
}).catch((err) => {
    console.error('Failed to connect to database:', err.message);
});