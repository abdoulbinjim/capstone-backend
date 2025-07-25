const mongoose = require('mongoose');

const resetSchema = new mongoose.Schema({
    owner: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    token: {
        type: String,
        required: true
    },
    createdAt: {
        type: Date,
        default: Date.now,
        expires: 3600 // 1 hour
    }
}, { timestamps: true });

module.exports = mongoose.model('ResetToken', resetSchema);