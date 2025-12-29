# App Setup Guide

This guide will help you get the app ready to run.

## Prerequisites

- Node.js (v18 or higher recommended) - **⚠️ Install first if you get "command not found: npm"**
- Python 3.11+ (for background removal feature)
- PostgreSQL database (Neon, Supabase, or Railway)
- Supabase account (for authentication)

## Step 0: Install Node.js (If Not Already Installed)

If you see "command not found: npm", install Node.js first:

**Quick install with Homebrew:**
```bash
brew install node
```

**Verify installation:**
```bash
node --version
npm --version
```

For other installation methods, see `INSTALL_NODE.md`.

## Step 1: Install Node.js Dependencies

```bash
npm install
```

This will install all required packages including the newly added `node-fetch`.

## Step 2: Install Python Dependencies

The app uses Python for background removal. Install dependencies using:

```bash
# Using uv (recommended)
uv sync

# OR using pip
pip install -r requirements.txt
# Note: If requirements.txt doesn't exist, install manually:
pip install rembg pillow onnxruntime
```

## Step 3: Configure Environment Variables

Copy the `.env` file template and fill in your values. Required variables:

### Critical (App won't start without these):
- `DATABASE_URL` - PostgreSQL connection string
  - Format: `postgresql://user:password@host:port/database`
  - Get from: Neon, Supabase, or Railway dashboard

### Core Features (Required for full functionality):
- `SUPABASE_URL` - Your Supabase project URL
  - Get from: Supabase Dashboard → Settings → API
- `SUPABASE_SERVICE_ROLE_KEY` - Supabase service role key
  - Get from: Supabase Dashboard → Settings → API → service_role key
- `AI_INTEGRATIONS_OPENAI_API_KEY` - OpenAI API key for outfit generation
  - Get from: https://platform.openai.com/api-keys
- `AI_INTEGRATIONS_OPENAI_BASE_URL` - OpenAI API base URL
  - Usually: `https://api.openai.com/v1`
- `OPENAI_API_KEY` - Direct OpenAI API key for image analysis
  - Get from: https://platform.openai.com/api-keys
- `RAPIDAPI_KEY` - RapidAPI key for fashion product search
  - Get from: https://rapidapi.com
  - Subscribe to: ASOS API and Real-Time Product Search

### Optional:
- `AI_INTEGRATIONS_GEMINI_API_KEY` - Google Gemini API key (for color verification)
- `SESSION_SECRET` - Random 32+ character string for session encryption
  - Generate: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
- `PORT` - Server port (defaults to 5000)

## Step 4: Verify Environment Variables

Run the verification script:

```bash
npm run check:env
```

This will show which variables are set and which are missing (without exposing values).

## Step 5: Initialize Database

Push the database schema:

```bash
npm run db:push
```

This will create all necessary tables in your PostgreSQL database.

## Step 6: Test Server Startup

Start the development server:

```bash
npm run server:dev
```

Or start both server and Expo:

```bash
npm run dev
```

## Troubleshooting

### "node-fetch" module not found
- Run `npm install` to install dependencies

### "DATABASE_URL must be set" error
- Ensure `.env` file exists and contains `DATABASE_URL`
- Check that the connection string is correct

### "Supabase credentials not configured" warning
- Add `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to `.env`
- Authentication features will not work without these

### Python background removal fails
- Ensure Python 3.11+ is installed
- Install Python dependencies: `uv sync` or `pip install rembg pillow onnxruntime`

### Database connection errors
- Verify `DATABASE_URL` is correct
- Check that your database is accessible
- Ensure database exists and you have proper permissions

## Next Steps

Once everything is set up:
1. Run `npm run check:env` to verify configuration
2. Run `npm run db:push` to initialize database
3. Run `npm run server:dev` to start the backend
4. Run `npm run expo:dev:local` to start the frontend (in another terminal)

