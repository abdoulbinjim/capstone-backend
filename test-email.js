require('dotenv').config();
const { createTransporter, createMailOptions } = require('./utils/email');

const testSendgrid = async () => {
  const transporter = createTransporter();
  const mailOptions = createMailOptions(
    'abdoul.binjim@gmail.com', // change to your own inbox
    'Test Email from Helpdesk',
    'This is the text version.',
    '<p>This is the <strong>HTML</strong> version</p>'
  );

  try {
    const [resp] = await transporter.send(mailOptions);
    console.log('Email sent:', resp.statusCode);
  } catch (err) {
    console.error('SendGrid error:', err.response?.body || err.message);
  }
};

testSendgrid();
