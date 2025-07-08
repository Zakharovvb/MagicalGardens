#!/usr/bin/env node

// Deployment script for Beget hosting
// Automatically configures the bot for Beget environment

import fs from 'fs';
import path from 'path';

console.log('🚀 Configuring Philharmonic Bot for Beget deployment...');

// 1. Create production environment file
const envContent = `# Beget Production Configuration
NODE_ENV=production
PORT=3000

# Required: Your Telegram Bot Token
TELEGRAM_BOT_TOKEN=YOUR_BOT_TOKEN_HERE

# Optional: Google Sheets Integration
GOOGLE_SHEETS_ID=YOUR_GOOGLE_SHEETS_ID
GOOGLE_SERVICE_ACCOUNT_EMAIL=your-service@project.iam.gserviceaccount.com
GOOGLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\\nYOUR_PRIVATE_KEY\\n-----END PRIVATE KEY-----"

# Optional: Voice Features
OPENAI_API_KEY=YOUR_OPENAI_KEY

# Bot will work without these optional features
`;

fs.writeFileSync('.env.production', envContent);
console.log('✅ Created .env.production file');

// 2. Create PM2 ecosystem file
const pm2Config = {
  apps: [{
    name: 'philharmonic-bot',
    script: 'server/index.ts',
    interpreter: 'tsx',
    env: {
      NODE_ENV: 'development'
    },
    env_production: {
      NODE_ENV: 'production',
      PORT: 3000
    },
    instances: 1,
    autorestart: true,
    watch: false,
    max_memory_restart: '1G',
    error_file: './logs/err.log',
    out_file: './logs/out.log',
    log_file: './logs/combined.log',
    time: true
  }]
};

fs.writeFileSync('ecosystem.config.js', `module.exports = ${JSON.stringify(pm2Config, null, 2)};`);
console.log('✅ Created PM2 ecosystem configuration');

// 3. Create logs directory
if (!fs.existsSync('logs')) {
  fs.mkdirSync('logs');
  console.log('✅ Created logs directory');
}

// 4. Create deployment instructions
const deployInstructions = `# Beget Deployment Instructions

## Step 1: Upload Files
1. Upload all project files to your Beget server via FTP/SSH
2. Navigate to project directory: cd /path/to/your/project

## Step 2: Install Dependencies
\`\`\`bash
npm install
npm install -g pm2 tsx
\`\`\`

## Step 3: Configure Environment
1. Edit .env.production file:
   - Set your TELEGRAM_BOT_TOKEN
   - Add optional Google Sheets and OpenAI keys

## Step 4: Build Project
\`\`\`bash
npm run build
\`\`\`

## Step 5: Start with PM2
\`\`\`bash
pm2 start ecosystem.config.js --env production
pm2 startup
pm2 save
\`\`\`

## Step 6: Monitor
\`\`\`bash
pm2 status
pm2 logs philharmonic-bot
\`\`\`

Your bot will be running 24/7 on Beget!
`;

fs.writeFileSync('BEGET-QUICK-START.md', deployInstructions);
console.log('✅ Created deployment instructions');

// 5. Update package.json scripts for Beget
const packageJson = JSON.parse(fs.readFileSync('package.json', 'utf8'));

if (!packageJson.scripts.deploy) {
  packageJson.scripts = {
    ...packageJson.scripts,
    'deploy': 'node beget-deploy.js',
    'start:prod': 'NODE_ENV=production node dist/index.js',
    'pm2:start': 'pm2 start ecosystem.config.js --env production',
    'pm2:stop': 'pm2 stop philharmonic-bot',
    'pm2:restart': 'pm2 restart philharmonic-bot',
    'pm2:logs': 'pm2 logs philharmonic-bot'
  };
  
  fs.writeFileSync('package.json', JSON.stringify(packageJson, null, 2));
  console.log('✅ Updated package.json with deployment scripts');
}

console.log(`
🎉 Beget deployment configuration complete!

Next steps:
1. Upload project to your Beget server
2. Run: npm install
3. Edit .env.production with your bot token
4. Run: npm run build
5. Run: npm run pm2:start

Your bot will run 24/7 on Beget hosting!

Need help? Check BEGET-DEPLOYMENT.md for detailed instructions.
`);