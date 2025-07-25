const sgMail = require('@sendgrid/mail');
sgMail.setApiKey(process.env.SENDGRID_API_KEY);

/**
 * Send notification to a user.
 * @param {String} to - Email address of the user
 * @param {String} subject - Subject line
 * @param {String} message - Body of the email
 */
const sendNotification = async (to, subject, message) => {
  try {
    const msg = {
      to,
      from: process.env.SENDER_EMAIL, // Use a verified sender
      subject,
      html: `<p>${message}</p>`,
    };

    await sgMail.send(msg);
    console.log(`Notification sent to ${to}`);
  } catch (error) {
    console.error(`Failed to send notification to ${to}:`, error.message);
  }
};

module.exports = sendNotification;