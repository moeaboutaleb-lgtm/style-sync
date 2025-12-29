# Deployment Guide

This guide covers deploying the Style Sync app to cloud platforms for production use.

## Prerequisites

- GitHub repository with your code
- Cloud platform account (Railway, Render, Fly.io, etc.)
- All environment variables configured

## Quick Start: Railway Deployment

Railway is recommended for its simplicity and free tier.

### Step 1: Prepare Your Code

1. **Ensure `.env` is in `.gitignore`** (already done)
2. **Push code to GitHub:**
   ```bash
   git add .
   git commit -m "Prepare for deployment"
   git push origin main
   ```

### Step 2: Deploy to Railway

1. **Sign up/Login to Railway:**
   - Go to https://railway.app
   - Sign up with GitHub

2. **Create New Project:**
   - Click "New Project"
   - Select "Deploy from GitHub repo"
   - Choose your repository
   - Railway will auto-detect Node.js

3. **Configure Environment Variables:**
   - Go to your project → Variables tab
   - Add all variables from your `.env` file:
     - `DATABASE_URL`
     - `SUPABASE_URL`
     - `SUPABASE_SERVICE_ROLE_KEY`
     - `AI_INTEGRATIONS_OPENAI_API_KEY`
     - `AI_INTEGRATIONS_OPENAI_BASE_URL`
     - `OPENAI_API_KEY`
     - `RAPIDAPI_KEY`
     - `SESSION_SECRET`
     - `PORT` (optional, defaults to 5000)
     - `NODE_ENV=production`
     - `EXPO_PUBLIC_DOMAIN` (set to your Railway URL, e.g., `https://yourapp.up.railway.app`)
       - **Important:** This is required for Expo builds. Set it to your Railway deployment URL.
       - If not set, the build will use a placeholder domain and may need URL updates later.

4. **Configure Build Settings:**
   - Railway auto-detects, but verify:
     - **Build Command:** `npm install`
     - **Start Command:** `npm run server:prod`
     - **Root Directory:** `/` (or `myb` if deploying from monorepo root)

5. **Deploy:**
   - Railway will automatically build and deploy
   - Wait for deployment to complete
   - Note your app URL (e.g., `https://yourapp.railway.app`)

### Step 3: Initialize Database

After deployment, initialize your database schema:

1. **Option A: Using Railway CLI:**
   ```bash
   npm install -g @railway/cli
   railway login
   railway link
   railway run npm run db:push
   ```

2. **Option B: Using Railway Dashboard:**
   - Go to your project → Deployments
   - Click on a deployment → View Logs
   - Run: `npm run db:push` in the shell

3. **Option C: Local with Remote DB:**
   ```bash
   # Set DATABASE_URL to your cloud database
   DATABASE_URL=your-cloud-db-url npm run db:push
   ```

### Step 4: Configure Expo for Cloud Server

Update your Expo app to connect to the cloud server:

1. **Set Environment Variable:**
   ```env
   EXPO_PUBLIC_DOMAIN=https://yourapp.railway.app
   ```

2. **Rebuild/Reload Expo:**
   - The app will now connect to your cloud server
   - No need for local IP addresses!

### Step 5: Verify Deployment

1. **Check Server Health:**
   ```bash
   curl https://yourapp.railway.app/api/auth/health
   ```
   Should return: `{"status":"ok","auth":"supabase","configured":true}`

2. **Test from Expo App:**
   - Open Expo Go
   - The app should connect to `https://yourapp.railway.app`
   - No connection errors!

## Alternative Platforms

### Render

1. **Create New Web Service:**
   - Connect GitHub repo
   - Build Command: `npm install`
   - Start Command: `npm run server:prod`
   - Environment: Node

2. **Add Environment Variables:**
   - Same as Railway (see Step 2.3 above)

3. **Deploy:**
   - Render will auto-deploy on git push

### Fly.io

1. **Install Fly CLI:**
   ```bash
   curl -L https://fly.io/install.sh | sh
   ```

2. **Create App:**
   ```bash
   fly launch
   ```

3. **Set Secrets:**
   ```bash
   fly secrets set DATABASE_URL=...
   fly secrets set SUPABASE_URL=...
   # ... etc
   ```

4. **Deploy:**
   ```bash
   fly deploy
   ```

## Environment Variables Reference

See `.env.example` for a complete list of required variables.

### Critical (Required):
- `DATABASE_URL` - PostgreSQL connection string
- `SUPABASE_URL` - Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY` - Supabase service role key

### Core Features:
- `AI_INTEGRATIONS_OPENAI_API_KEY` - For outfit generation
- `AI_INTEGRATIONS_OPENAI_BASE_URL` - OpenAI API endpoint
- `OPENAI_API_KEY` - For image analysis
- `RAPIDAPI_KEY` - For fashion product search

### Optional:
- `AI_INTEGRATIONS_GEMINI_API_KEY` - For color verification
- `SESSION_SECRET` - For session management
- `PORT` - Server port (defaults to 5000)

## Post-Deployment Checklist

- [ ] Database schema initialized (`npm run db:push`)
- [ ] All environment variables set in cloud platform
- [ ] Server health check passes
- [ ] Expo app connects to cloud server
- [ ] Authentication works (Supabase)
- [ ] API endpoints respond correctly
- [ ] CORS configured for your Expo app domain

## Troubleshooting

### Server won't start
- Check environment variables are all set
- Verify `DATABASE_URL` is correct
- Check build logs for errors

### Database connection fails
- Verify `DATABASE_URL` format: `postgresql://user:pass@host:port/db`
- Check database is accessible from cloud platform
- Ensure database exists and user has permissions

### Expo can't connect
- Verify `EXPO_PUBLIC_DOMAIN` is set to your cloud URL
- Check server is running: `curl https://yourapp.railway.app/api/auth/health`
- Ensure CORS allows your Expo app origin

### Authentication fails
- Verify `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are correct
- Check Supabase project is active
- Verify redirect URIs in Supabase dashboard

## Custom Domain (Optional)

To use a custom domain:

1. **Add Domain in Railway:**
   - Project → Settings → Domains
   - Add your custom domain
   - Follow DNS setup instructions

2. **Update Expo Config:**
   ```env
   EXPO_PUBLIC_DOMAIN=https://yourdomain.com
   ```

## Monitoring & Logs

- **Railway:** View logs in dashboard → Deployments → Logs
- **Render:** View logs in dashboard → Logs tab
- **Fly.io:** `fly logs` command

## Scaling

For production scaling:
- Enable auto-scaling in platform settings
- Set up database connection pooling (already configured)
- Monitor resource usage
- Consider CDN for static assets

