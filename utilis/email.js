// utils/email.js
const sgMail = require('@sendgrid/mail');
const dotenv = require('dotenv');
require('dotenv').config();

sgMail.setApiKey(process.env.SENDGRID_API_KEY);

// Return the SendGrid SDK itself
const createTransporter = () => sgMail;

// Build the email options object
const createMailOptions = (to, subject, text, html = '') => {
    return {
        to,
        from: process.env.authemail, // Must be verified in SendGrid
        subject,
        text,
        html,
    };
};

module.exports = {
    createTransporter,
    createMailOptions
};
