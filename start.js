#!/usr/bin/env node

// Production startup script for Replit deployment
// This ensures the bot starts correctly in production environment

console.log('Starting Philharmonic Bot in production mode...');

// Set production environment
process.env.NODE_ENV = 'production';

// Remove local bot disable flag for production
if (process.env.DISABLE_LOCAL_BOT === 'true') {
  console.log('Removing DISABLE_LOCAL_BOT for production deployment');
  delete process.env.DISABLE_LOCAL_BOT;
}

// Required environment variables check
const requiredEnvVars = [
  'TELEGRAM_BOT_TOKEN'
];

const optionalEnvVars = [
  'GOOGLE_SHEETS_ID',
  'GOOGLE_SERVICE_ACCOUNT_EMAIL', 
  'GOOGLE_PRIVATE_KEY'
];

console.log('Checking required environment variables...');
const missingVars = requiredEnvVars.filter(varName => !process.env[varName]);

if (missingVars.length > 0) {
  console.error('Missing required environment variables:', missingVars);
  console.error('Please set these variables in your Replit deployment settings');
  process.exit(1);
}

console.log('All required environment variables present');

// Check optional variables
const missingOptional = optionalEnvVars.filter(varName => !process.env[varName]);
if (missingOptional.length > 0) {
  console.warn('Optional environment variables not set (Google Sheets features may not work):', missingOptional);
}

// Import and start the server
import('./dist/index.js');