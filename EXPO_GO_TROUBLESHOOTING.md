# Expo Go Troubleshooting Guide

## Problem
Expo Go closes immediately after scanning QR code, especially after running `npx expo start --tunnel`.

## Root Cause Analysis

### What `npx expo start --tunnel` Does
- Creates a tunnel URL (e.g., `exp://abc-123.ngrok.io`)
- Expo Go caches this URL in the device
- When you scan a new QR code, Expo Go might try to use the cached tunnel URL instead of the new Railway URL

## Step-by-Step Troubleshooting

### Step 1: Clear Expo Go Cache on Your Device

**On iOS:**
1. Delete Expo Go app
2. Reinstall from App Store
3. OR: Settings → Expo Go → Clear Cache (if available)

**On Android:**
1. Settings → Apps → Expo Go → Storage → Clear Cache
2. OR: Delete and reinstall Expo Go

### Step 2: Verify What URL Expo Go is Trying to Connect To

**Check Railway Logs:**
1. Go to Railway dashboard
2. Click your project → Deployments → Latest deployment
3. Open Logs tab
4. Scan the QR code again
5. Watch the logs to see:
   - Is the manifest request coming through? (look for `/manifest` or `/` with `expo-platform` header)
   - Is the bundle request coming through? (look for `/index.bundle`)
   - What errors are appearing?

### Step 3: Test the Manifest Endpoint Directly

**In your browser or curl:**
```bash
# Test manifest for iOS
curl -H "expo-platform: ios" https://style-sync-production.up.railway.app/manifest

# Test manifest for Android  
curl -H "expo-platform: android" https://style-sync-production.up.railway.app/manifest

# Test bundle endpoint
curl "https://style-sync-production.up.railway.app/index.bundle?platform=ios&dev=false&hot=false&minify=true"
```

**What to check:**
- Does the manifest return valid JSON?
- Does it have `launchAsset.url` pointing to the bundle?
- Does the bundle endpoint return JavaScript (not JSON error)?

### Step 4: Check Expo Go Connection Method

**Option A: Manual URL Entry (Most Reliable)**
1. Open Expo Go
2. Tap "Enter URL manually"
3. Enter: `exps://style-sync-production.up.railway.app`
4. Tap "Connect"

**Option B: QR Code**
- Make sure you're scanning the QR code from Railway (not from a local Expo server)
- The QR code should point to: `exps://style-sync-production.up.railway.app`

### Step 5: Verify Server is Responding Correctly

**Check these endpoints return 200:**
- `https://style-sync-production.up.railway.app/` (landing page)
- `https://style-sync-production.up.railway.app/manifest` (with expo-platform header)
- `https://style-sync-production.up.railway.app/index.bundle?platform=ios` (bundle)

## Common Issues and Fixes

### Issue 1: Expo Go Closes Immediately
**Cause:** Bundle endpoint returns invalid JavaScript or crashes
**Fix:** 
- Check Railway logs for bundle request errors
- Verify bundle endpoint returns `application/javascript` content-type
- Ensure bundle is valid JavaScript (not JSON error)

### Issue 2: "Manifest not found"
**Cause:** Manifest endpoint not responding correctly
**Fix:**
- Check `expo-platform` header is being sent
- Verify manifest route is registered before other routes
- Check manifest returns valid JSON with required fields

### Issue 3: "Could not load bundle"
**Cause:** Bundle URL in manifest is incorrect or bundle doesn't exist
**Fix:**
- Verify `launchAsset.url` in manifest matches actual bundle endpoint
- Check bundle exists at that URL
- Ensure bundle is accessible (CORS headers)

### Issue 4: Cached Tunnel URL
**Cause:** Expo Go cached old tunnel URL from `npx expo start --tunnel`
**Fix:**
- Clear Expo Go app cache (see Step 1)
- Use manual URL entry instead of QR code
- Restart Expo Go app

## Debugging Checklist

- [ ] Expo Go cache cleared on device
- [ ] Railway logs show manifest request
- [ ] Railway logs show bundle request  
- [ ] Manifest returns valid JSON with `launchAsset`
- [ ] Bundle endpoint returns JavaScript (not JSON)
- [ ] Bundle endpoint has correct content-type header
- [ ] CORS headers are set on bundle endpoint
- [ ] No errors in Railway logs when scanning QR code
- [ ] Testing with manual URL entry (not just QR code)

## Next Steps After Troubleshooting

Once you identify the issue:
1. Note what error appears in Railway logs
2. Check which endpoint is failing (manifest vs bundle)
3. Verify the response format matches Expo Go expectations
4. Test with manual URL entry to rule out QR code issues


