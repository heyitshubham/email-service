require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');

const app = express();
const PORT = process.env.PORT || 3001;

// Security and parsing middleware
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request logging
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'email-service',
    timestamp: new Date().toISOString(),
    smtp: {
      configured: !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD),
      host: process.env.SMTP_HOST || 'not configured'
    }
  });
});

// API Key authentication middleware for /send endpoint
app.use('/send', (req, res, next) => {
  const apiKey = req.headers['x-api-key'];

  // Check if API key is provided
  if (!apiKey) {
    console.warn('⚠️  Request without API key');
    return res.status(401).json({
      success: false,
      message: 'API key required'
    });
  }

  // Validate API key
  if (apiKey !== process.env.API_KEY) {
    console.warn('⚠️  Invalid API key attempt');
    return res.status(401).json({
      success: false,
      message: 'Invalid API key'
    });
  }

  // API key is valid, proceed
  next();
});

// Email routes
const emailController = require('./controllers/email.controller');
app.post('/send', emailController.sendEmail);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Endpoint not found'
  });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(500).json({
    success: false,
    message: 'Internal server error',
    error: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Email Service running on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`SMTP Host: ${process.env.SMTP_HOST || 'not configured'}`);
  console.log(`SMTP Port: ${process.env.SMTP_PORT || 'not configured'}`);
});

module.exports = app;
