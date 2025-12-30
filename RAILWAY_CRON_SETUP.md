# Daily Inspiration Generation - Code-Based Scheduling

## Overview

Daily inspiration generation is now handled **automatically in code** using `node-cron`. No Railway cron configuration is needed!

The system:
- Runs automatically daily at **4:00 AM UTC**
- Checks for missed runs on server startup
- Only runs missed generation if more than 4 hours have passed since today's 4 AM
- Only runs if more than 4 hours remain until next 4 AM
- Provides detailed progress logging in Railway deploy logs

## How It Works

The scheduled task is built into `server/index.ts` and runs as part of your main server process:

1. **Scheduled Run**: Daily at 4:00 AM UTC via `node-cron`
2. **Startup Check**: On server start, checks if a run was missed
3. **Smart Timing**: Only runs missed generation if timing conditions are met
4. **Progress Tracking**: Detailed logs with percentage completion

## What You'll See in Logs

When the server starts, you'll see:
```
[CRON] ✅ Scheduled daily inspiration generation: 4:00 AM UTC
[CRON] Checking missed generation:
[CRON]   Current UTC: 2025-12-30T14:30:00.000Z
[CRON]   Today's 4 AM UTC: 2025-12-30T04:00:00.000Z
[CRON]   Next 4 AM UTC: 2025-12-31T04:00:00.000Z
[CRON]   Hours since today's 4 AM: 10.5
[CRON]   Hours until next 4 AM: 13.5
[CRON]   ✅ Should run missed generation (0/32 cohorts complete)
[CRON] Running missed generation on startup...
```

During generation:
```
[CRON] 📊 Total cohorts to generate: 32
[CRON] 📊 Progress: 0% (0/32)
[CRON] Processing cohort 1/32
[CRON] Progress: 3% (1/32)
[CRON] 📊 ===== MILESTONE: 25% Complete =====
```

## Configuration

No configuration needed! The schedule is hardcoded to:
- **Schedule**: `0 4 * * *` (daily at 4 AM UTC)
- **Timezone**: UTC
- **Startup check**: Enabled by default

## Manual Testing

You can still manually trigger generation using the existing script:

```bash
npm run inspirations:generate
```

Or check status:
```bash
npm run inspirations:cron -- --status
```

## Monitoring

View logs in Railway:
1. Go to your service → **Deployments** tab
2. Click on a deployment → **Deploy Logs**
3. Filter/search for `[CRON]` to see only cron-related logs

## Benefits Over Railway Cron

- ✅ No Railway cron configuration needed
- ✅ Runs automatically with your server
- ✅ Smart missed-run detection
- ✅ Detailed progress logging
- ✅ No separate service required
- ✅ Works with existing `railway.json`

## Troubleshooting

**Generation not running?**
- Check logs for `[CRON]` messages
- Verify server is running (not just deployed)
- Check if timing conditions are met (4+ hours from 4 AM)

**Want to disable startup check?**
- Set environment variable: `RUN_INSPIRATIONS_ON_STARTUP=false`

**Need to change schedule?**
- Edit the cron expression in `server/index.ts`:
  ```typescript
  cron.schedule("0 4 * * *", ...)  // Change this
  ```

---

**Last Updated:** December 2025  
**Implementation:** Code-based scheduling in `server/index.ts`  
**No Railway cron configuration required**
