# Beget Deployment Instructions

## Step 1: Upload Files
1. Upload all project files to your Beget server via FTP/SSH
2. Navigate to project directory: cd /path/to/your/project

## Step 2: Install Dependencies
```bash
npm install
npm install -g pm2 tsx
```

## Step 3: Configure Environment
1. Edit .env.production file:
   - Set your TELEGRAM_BOT_TOKEN
   - Add optional Google Sheets and OpenAI keys

## Step 4: Build Project
```bash
npm run build
```

## Step 5: Start with PM2
```bash
pm2 start ecosystem.config.js --env production
pm2 startup
pm2 save
```

## Step 6: Monitor
```bash
pm2 status
pm2 logs philharmonic-bot
```

Your bot will be running 24/7 on Beget!
