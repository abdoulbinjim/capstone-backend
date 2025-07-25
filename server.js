// server.js
const dotenv = require('dotenv');
dotenv.config();

const app = require('./app');
const connectDB = require('./config/db');
const dailySummaryJob = require('./jobs/dailySummary');

// Connect to DB and start server
connectDB().then(() => {
    const PORT = process.env.PORT || 5000;
    app.listen(PORT, () => {
        console.log(`Server is running on port ${PORT}`);
        
        dailySummaryJob.start();
    });
}).catch((err) => {
    console.error('Failed to connect to database:', err.message);
});