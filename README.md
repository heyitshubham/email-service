# Email Service - Generic SMTP Microservice

A lightweight, standalone email sending microservice designed to be deployed on AWS. This service handles pure SMTP email delivery while your main application handles all content and business logic.

## Features

- ✉️ Generic email sending via SMTP
- 🔒 Secure with Helmet.js
- 🚀 Easy AWS deployment
- 🐳 Docker ready
- 📊 Health check endpoint
- ⚡ Lightweight and fast

## API Documentation

### Health Check

**Endpoint:** `GET /health`

**Response:**
```json
{
  "status": "healthy",
  "service": "email-service",
  "timestamp": "2025-11-10T10:30:00.000Z",
  "smtp": {
    "configured": true,
    "host": "smtp.gmail.com"
  }
}
```

### Send Email

**Endpoint:** `POST /send`

**Authentication:** Required via `x-api-key` header

**Headers:**
```
Content-Type: application/json
x-api-key: your-api-key-here
```

**Request Body:**
```json
{
  "to": "recipient@example.com",
  "subject": "Email Subject",
  "html": "<h1>Email Content</h1><p>HTML body</p>",
  "text": "Plain text version (optional)",
  "from": "Sender Name <sender@example.com> (optional)",
  "cc": "cc@example.com (optional)",
  "bcc": "bcc@example.com (optional)",
  "replyTo": "reply@example.com (optional)",
  "attachments": [
    {
      "filename": "document.pdf",
      "content": "base64_encoded_content",
      "encoding": "base64"
    }
  ]
}
```

**Required Fields:**
- `to` - Recipient email address
- `subject` - Email subject
- `html` or `text` - Email body (at least one required)

**Success Response (200):**
```json
{
  "success": true,
  "message": "Email sent successfully",
  "data": {
    "messageId": "<unique-message-id>",
    "to": "recipient@example.com",
    "subject": "Email Subject",
    "sentAt": "2025-11-10T10:30:00.000Z"
  }
}
```

**Error Response (400/500):**
```json
{
  "success": false,
  "message": "Error description"
}
```

**Authentication Error (401):**
```json
{
  "success": false,
  "message": "API key required"
}
```
or
```json
{
  "success": false,
  "message": "Invalid API key"
}
```

## Environment Variables

Create a `.env` file based on `.env.example`:

```env
# Server Configuration
PORT=3001
NODE_ENV=production

# API Security
API_KEY=your-secret-api-key-here

# SMTP Configuration
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=your-app-password

# Optional: Default sender info
SMTP_FROM_EMAIL=your-email@gmail.com
SMTP_FROM_NAME=Your App Name
```

### SMTP Provider Examples

#### Gmail
```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=your-app-password
```

#### SendGrid
```env
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=apikey
SMTP_PASSWORD=your-sendgrid-api-key
```

#### AWS SES
```env
SMTP_HOST=email-smtp.us-east-1.amazonaws.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-smtp-username
SMTP_PASSWORD=your-smtp-password
```

## Local Development

1. **Install dependencies:**
```bash
cd email-service
npm install
```

2. **Configure environment:**
```bash
cp .env.example .env
# Edit .env with your SMTP credentials
```

3. **Run the service:**
```bash
npm run dev
```

4. **Test the service:**
```bash
curl http://localhost:3001/health
```

## Docker Deployment

### Build and run with Docker:
```bash
docker build -t email-service .
docker run -p 3001:3001 --env-file .env email-service
```

### Or use Docker Compose:
```bash
docker-compose up -d
```

## AWS EC2 Deployment

### Option 1: Manual Deployment

1. **Launch an EC2 instance:**
   - Ubuntu Server 22.04 LTS
   - t2.micro or larger
   - Security group: Allow inbound on ports 22 (SSH) and 3001

2. **Connect to your instance:**
```bash
ssh -i your-key.pem ubuntu@your-ec2-ip
```

3. **Install Node.js:**
```bash
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs
```

4. **Upload your service:**
```bash
# On your local machine
scp -i your-key.pem -r email-service ubuntu@your-ec2-ip:~/
```

5. **Setup and run:**
```bash
cd ~/email-service
npm install --production
cp .env.example .env
nano .env  # Configure your SMTP settings

# Install PM2 for process management
sudo npm install -g pm2

# Start the service
pm2 start index.js --name email-service
pm2 save
pm2 startup  # Follow the instructions
```

### Option 2: Docker on EC2

1. **Install Docker:**
```bash
sudo apt-get update
sudo apt-get install -y docker.io docker-compose
sudo usermod -aG docker ubuntu
```

2. **Deploy with Docker:**
```bash
cd ~/email-service
docker-compose up -d
```

### Option 3: AWS Elastic Container Service (ECS)

1. **Build and push to ECR:**
```bash
# Create ECR repository
aws ecr create-repository --repository-name email-service

# Login to ECR
aws ecr get-login-password --region us-east-1 | docker login --username AWS --password-stdin your-account-id.dkr.ecr.us-east-1.amazonaws.com

# Build and push
docker build -t email-service .
docker tag email-service:latest your-account-id.dkr.ecr.us-east-1.amazonaws.com/email-service:latest
docker push your-account-id.dkr.ecr.us-east-1.amazonaws.com/email-service:latest
```

2. **Create ECS Task Definition and Service via AWS Console**

## Integration with Main Service

Update your main service to call this email service:

```javascript
const axios = require('axios');

const EMAIL_SERVICE_URL = process.env.EMAIL_SERVICE_URL || 'http://localhost:3001';

async function sendEmailViaService(emailData) {
  try {
    const response = await axios.post(`${EMAIL_SERVICE_URL}/send`, emailData, {
      headers: {
        'x-api-key': process.env.EMAIL_SERVICE_API_KEY
      },
      timeout: 35000 // 35 second timeout
    });

    return response.data;
  } catch (error) {
    console.error('Email service error:', error.message);
    throw error;
  }
}

// Example: Send OTP email
async function sendOtpEmail(email, otp, expiryMinutes = 10) {
  const formattedOtp = String(otp).split('').join(' ');

  const htmlBody = `
    <div style="font-family: Arial, sans-serif; color: #1f2933;">
      <h2 style="color:#111827;">Your Verification Code</h2>
      <p>Hello,</p>
      <p>Your one-time password (OTP) for email verification is:</p>
      <p style="font-size: 24px; font-weight: bold; letter-spacing: 4px;">${formattedOtp}</p>
      <p>This code is valid for ${expiryMinutes} minutes.</p>
      <p>If you did not request this code, please ignore this email.</p>
      <p>Thank you,<br />Team GloryLive</p>
    </div>
  `;

  return await sendEmailViaService({
    to: email,
    subject: 'Your GloryLive verification code',
    html: htmlBody
  });
}

module.exports = { sendEmailViaService, sendOtpEmail };
```

## Testing

### Test with curl:
```bash
curl -X POST http://localhost:3001/send \
  -H "Content-Type: application/json" \
  -H "x-api-key: your-api-key-here" \
  -d '{
    "to": "recipient@example.com",
    "subject": "Test Email",
    "html": "<h1>Hello</h1><p>This is a test email.</p>"
  }'
```

### Test with Postman:
- Method: POST
- URL: `http://your-aws-ip:3001/send`
- Headers:
  - `Content-Type`: `application/json`
  - `x-api-key`: `your-api-key-here`
- Body (JSON):
```json
{
  "to": "test@example.com",
  "subject": "Test Email",
  "html": "<h1>Test</h1>"
}
```

## Monitoring

### PM2 Monitoring:
```bash
pm2 status
pm2 logs email-service
pm2 monit
```

### Docker Monitoring:
```bash
docker logs email-service
docker stats email-service
```

## Security Considerations

- 🔒 Never commit `.env` file
- 🔐 Use app-specific passwords for Gmail
- 🔑 API key authentication is required for `/send` endpoint
- 🌐 Configure security groups to restrict access
- 🔐 Use strong, randomly generated API keys in production
- 📊 Monitor rate limits from your SMTP provider
- 🛡️ Keep your API key secret and rotate it periodically

## Troubleshooting

### Common Issues:

**1. Connection timeout:**
- Check security group allows outbound SMTP traffic
- Verify SMTP credentials
- Some ISPs block port 25, use 587 or 465

**2. Authentication failed:**
- Use app-specific password for Gmail
- Verify SMTP_USER and SMTP_PASSWORD
- Check if 2FA is enabled

**3. Service not accessible:**
- Verify security group allows inbound on port 3001
- Check if service is running: `pm2 status` or `docker ps`

## License

ISC

## Support

For issues or questions, please check the logs:
- PM2: `pm2 logs email-service`
- Docker: `docker logs email-service`
