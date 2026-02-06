# Connecting Expo Go to Development Server

When running the app on Expo Go (mobile device), you need to configure it to connect to your development server.

## Problem

The mobile device can't connect to `localhost` because `localhost` on the device refers to the device itself, not your development machine.

## Solution

### Step 1: Find Your Computer's Local IP Address

**On macOS:**
```bash
ipconfig getifaddr en0
# OR if that doesn't work:
ifconfig | grep "inet " | grep -v 127.0.0.1
```

**On Linux:**
```bash
hostname -I | awk '{print $1}'
```

**On Windows:**
```bash
ipconfig
# Look for "IPv4 Address" under your active network adapter
```

You'll get something like: `192.168.1.100` or `10.0.0.5`

### Step 2: Set the Local IP in Environment

**Option A: Set in .env file (Recommended)**
Add to your `.env` file:
```env
LOCAL_IP=192.168.1.100
EXPO_PUBLIC_LOCAL_IP=192.168.1.100
```
(Replace `192.168.1.100` with your actual IP)

**Option B: Set when starting Expo**
```bash
EXPO_PUBLIC_LOCAL_IP=192.168.1.100 npm run expo:dev:local
```

### Step 3: Make Sure Server is Running

The server should be listening on `0.0.0.0:5000` (which it now does). Start it:
```bash
npm run server:dev
```

### Step 4: Start Expo with Local IP

```bash
EXPO_PUBLIC_LOCAL_IP=192.168.1.100 npm run expo:dev:local
```

Or if you added it to `.env`, just:
```bash
npm run expo:dev:local
```

### Step 5: Connect from Expo Go

1. Open Expo Go on your mobile device
2. Make sure your phone is on the **same Wi-Fi network** as your computer
3. Scan the QR code or enter the connection URL manually
4. The app should now connect to `http://192.168.1.100:5000` instead of `localhost:5000`

## Alternative: Use Expo Tunnel

If you're having network issues, you can use Expo's tunnel mode:

```bash
npm run expo:dev:tunnel
```

This creates a tunnel that works even if your devices aren't on the same network, but it's slower.

## Troubleshooting

### "Could not connect to server"
- Verify server is running: Check terminal for "express server serving on 0.0.0.0:5000"
- Check firewall: macOS might block incoming connections
- Verify same network: Phone and computer must be on same Wi-Fi
- Check IP address: Make sure `EXPO_PUBLIC_LOCAL_IP` matches your computer's IP

### Firewall Issues (macOS)
If macOS blocks the connection:
1. System Settings → Network → Firewall
2. Allow incoming connections for Node.js/tsx
3. Or temporarily disable firewall for testing

### IP Address Changed
If your IP address changes (common with DHCP), update `EXPO_PUBLIC_LOCAL_IP` in `.env`






