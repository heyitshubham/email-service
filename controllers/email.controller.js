const nodemailer = require('nodemailer');

// Create SMTP transporter
function createTransporter() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASSWORD;

  if (!host || !user || !pass) {
    throw new Error('SMTP configuration is incomplete. Please check environment variables.');
  }

  console.log(`📧 Creating SMTP transporter: ${host}:${port} (secure: ${secure})`);

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 15000,
    pool: false,
  });
}

exports.sendEmail = async (req, res) => {
  try {
    const {
      to,
      subject,
      html,
      text,
      from,
      cc,
      bcc,
      replyTo,
      attachments
    } = req.body;

    // Validate required fields
    if (!to) {
      return res.status(400).json({
        success: false,
        message: 'Recipient email address (to) is required'
      });
    }

    if (!subject) {
      return res.status(400).json({
        success: false,
        message: 'Email subject is required'
      });
    }

    if (!html && !text) {
      return res.status(400).json({
        success: false,
        message: 'Email body (html or text) is required'
      });
    }

    // Get default from address
    const defaultFromEmail = process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER;
    const defaultFromName = process.env.SMTP_FROM_NAME || 'Email Service';
    const fromAddress = from || `${defaultFromName} <${defaultFromEmail}>`;

    console.log(`📧 Preparing to send email to: ${to}`);
    console.log(`   Subject: ${subject}`);
    console.log(`   From: ${fromAddress}`);

    // Create mail options
    const mailOptions = {
      from: fromAddress,
      to,
      subject,
      html,
      text
    };

    // Add optional fields
    if (cc) mailOptions.cc = cc;
    if (bcc) mailOptions.bcc = bcc;
    if (replyTo) mailOptions.replyTo = replyTo;
    if (attachments && Array.isArray(attachments)) {
      mailOptions.attachments = attachments;
    }

    // Create transporter and send email
    const transporter = createTransporter();

    const sendMailPromise = transporter.sendMail(mailOptions);

    // Add timeout (30 seconds)
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Email sending timeout after 30 seconds')), 30000);
    });

    const info = await Promise.race([sendMailPromise, timeoutPromise]);

    console.log(`✅ Email sent successfully to: ${to}`);
    console.log(`   Message ID: ${info.messageId}`);

    return res.status(200).json({
      success: true,
      message: 'Email sent successfully',
      data: {
        messageId: info.messageId,
        to,
        subject,
        sentAt: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error('❌ Error sending email:', error);

    let errorMessage = 'Failed to send email';
    let statusCode = 500;

    if (error.message.includes('timeout')) {
      errorMessage = 'Email service timeout. Please try again.';
      statusCode = 504;
    } else if (error.message.includes('authentication') || error.message.includes('auth')) {
      errorMessage = 'Email service authentication failed.';
      statusCode = 401;
    } else if (error.message.includes('connection')) {
      errorMessage = 'Unable to connect to email service.';
      statusCode = 503;
    } else if (error.message.includes('configuration')) {
      errorMessage = error.message;
      statusCode = 500;
    } else if (error.responseCode >= 400) {
      errorMessage = `SMTP error: ${error.response}`;
      statusCode = 502;
    }

    return res.status(statusCode).json({
      success: false,
      message: errorMessage,
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};
