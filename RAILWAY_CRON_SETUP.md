# Railway Cron Job Setup for Daily Inspirations

This guide explains how to set up a scheduled Railway cron job to automatically generate daily outfit inspirations.

## Overview

The daily inspiration pre-generation script creates outfit inspirations for all weather/gender combinations:
- **2 genders** (male, female)
- **4 weather types** (hot, cold, mild, rainy)
- **4 occasions** (Work, Casual, Date Night, Gym)
- **3 slots per occasion**

**Total: 96 inspirations per day**

The script runs daily at 4 AM UTC and can be triggered immediately for the first run.

## Prerequisites

- Railway project with your app deployed
- Database connection configured
- All environment variables set (especially OpenAI API keys for generation)

## Step-by-Step Setup

### Step 1: Create a New Service (Recommended)

1. **Go to your Railway project dashboard**
2. **Click "New" → "Service"**
3. **Select "GitHub Repo"** and choose your repository
4. **Name the service** (e.g., "Daily Inspirations Cron")

> **Note:** You can use your existing service, but creating a separate service is recommended for better isolation and monitoring.

### Step 2: Configure the Service

1. **Go to the service Settings tab**
2. **Set the Root Directory** (if deploying from monorepo):
   - If your code is in a subdirectory (e.g., `myb`), set Root Directory to that path
   - Otherwise, leave it as `/`

3. **Configure Build Settings:**
   - **Build Command:** `npm install`
   - Railway will auto-detect Node.js

### Step 3: Set Up Cron Schedule

1. **In the service Settings tab, scroll to "Cron Schedule"**
2. **Enable Cron Schedule**
3. **Enter the cron expression:** `0 4 * * *`
   - This runs daily at 4:00 AM UTC
   - To customize: [Cron Expression Generator](https://crontab.guru/)
4. **Set Start Command:** `npm run inspirations:cron`

### Step 4: Configure Environment Variables

1. **Go to the service Variables tab**
2. **Add all required environment variables:**
   - `DATABASE_URL` - PostgreSQL connection string
   - `AI_INTEGRATIONS_OPENAI_API_KEY` - OpenAI API key
   - `AI_INTEGRATIONS_OPENAI_BASE_URL` - OpenAI API base URL
   - `RAPIDAPI_KEY` - For product search (optional but recommended)
   - `NODE_ENV=production`

> **Tip:** You can use Railway's "Shared Variables" feature to share variables across services.

### Step 5: Run Immediately (First Time)

1. **After deploying the service, go to the Deployments tab**
2. **Find the latest deployment**
3. **Click the "Run now" button** (or three dots menu → "Run now")
4. **Monitor the logs** to verify it's working

The script will:
- Generate all incomplete cohorts
- Show progress in real-time
- Exit cleanly when complete

### Step 6: Verify It's Working

1. **Check the service logs:**
   - Go to the service → Logs tab
   - Look for `[CRON]` prefixed messages
   - Should see: "Started at [timestamp]", progress updates, and "Completed"

2. **Verify in your database:**
   - Check the `daily_inspirations` table
   - Should see entries for today's date
   - Each occasion should have 3 inspirations per gender/weather combo

3. **Test from your app:**
   - Open the app and navigate to daily inspirations
   - Should see outfit suggestions for all occasions

## Monitoring and Troubleshooting

### Viewing Logs

Railway provides real-time logs:
1. Go to your service → **Logs** tab
2. Filter by `[CRON]` to see only cron job logs
3. Logs include:
   - Start/end timestamps
   - Processing status for each cohort
   - Success/failure counts
   - Duration

### Common Issues

#### Issue: Script doesn't run
**Solutions:**
- Verify cron expression is correct (`0 4 * * *`)
- Check that "Start Command" is set to `npm run inspirations:cron`
- Ensure service is deployed successfully
- Check Railway status page for outages

#### Issue: Script fails with database errors
**Solutions:**
- Verify `DATABASE_URL` is set correctly
- Check database connection limits
- Ensure database is accessible from Railway

#### Issue: Script fails with OpenAI errors
**Solutions:**
- Verify `AI_INTEGRATIONS_OPENAI_API_KEY` is set
- Check API key has sufficient credits/quota
- Verify `AI_INTEGRATIONS_OPENAI_BASE_URL` is correct

#### Issue: No inspirations generated
**Solutions:**
- Check logs for error messages
- Run manually: `npm run inspirations:generate` locally
- Check database for existing inspirations (may already be complete)

### Manual Testing

You can test the script manually:

**Locally:**
```bash
npm run inspirations:generate
```

**In Railway (via CLI):**
```bash
railway run npm run inspirations:generate
```

**Check status only:**
```bash
railway run npm run inspirations:cron -- --status
```

## Script Options

The pre-generation script supports several options:

- **Default (incremental):** Only generates missing cohorts
  ```bash
  npm run inspirations:cron
  ```

- **Force regenerate all:**
  ```bash
  npm run inspirations:cron -- --force
  ```

- **Check status only:**
  ```bash
  npm run inspirations:cron -- --status
  ```

- **Retry failed with extra attempts:**
  ```bash
  npm run inspirations:cron -- --retry-failed
  ```

## Schedule Customization

To change the schedule, update the cron expression in Railway:

- **Daily at 4 AM UTC:** `0 4 * * *` (default)
- **Daily at midnight UTC:** `0 0 * * *`
- **Every 12 hours:** `0 */12 * * *`
- **Every 6 hours:** `0 */6 * * *`

Use [crontab.guru](https://crontab.guru/) to generate custom schedules.

## Cost Considerations

- **Railway:** Cron services use minimal resources (only run when scheduled)
- **OpenAI API:** ~96 API calls per day (one per cohort)
- **Database:** Minimal storage (inspirations are cleaned up after 7 days)

## Maintenance

The script automatically:
- ✅ Skips already-complete cohorts (idempotent)
- ✅ Retries failed cohorts (2-3 attempts)
- ✅ Cleans up data older than 7 days
- ✅ Exits cleanly for Railway to detect completion

## Next Steps

After setup:
1. ✅ Verify first run completed successfully
2. ✅ Check that inspirations appear in your app
3. ✅ Monitor logs for a few days to ensure reliability
4. ✅ Set up alerts if needed (Railway Pro feature)

## Support

If you encounter issues:
1. Check Railway service logs
2. Review script logs (filter by `[CRON]`)
3. Test manually with `npm run inspirations:generate`
4. Check database for existing data
5. Verify all environment variables are set

---

**Last Updated:** December 2025
**Script:** `server/preGenerateAllInspirations.ts`
**Cron Command:** `npm run inspirations:cron`

