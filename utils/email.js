const sgMail = require('@sendgrid/mail');
require('dotenv').config();

sgMail.setApiKey(process.env.SENDGRID_API_KEY);

const createTransporter = () => sgMail;

const createMailOptions = (to, subject, text, html = '') => {
    return {
        to,
        from: "abdulqudus.jimoh@aun.edu.ng",
        subject,
        text,
        html,
    };
};

const debugSend = async (options) => {
    try {
        const [resp] = await sgMail.send(options);
        console.log('SendGrid OK →', resp.statusCode);
        return resp;
    } catch (e) {
        console.error('SendGrid ERROR →', e.response?.body || e.message);
        throw e;
    }
};

module.exports = {
    createTransporter,
    createMailOptions,
    debugSend
};