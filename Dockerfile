# Use Node.js 20 on Ubuntu base image
FROM ubuntu:22.04

# Install system dependencies
RUN apt-get update && apt-get install -y \
    curl \
    ca-certificates \
    gnupg \
    lsb-release \
    python3.11 \
    python3.11-venv \
    python3-pip \
    libstdc++6 \
    libgomp1 \
    libgcc-s1 \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

# Install Node.js 20
RUN curl -fsSL https://deb.nodesource.com/setup_20.x | bash - \
    && apt-get install -y nodejs

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./
COPY requirements.txt ./

# Install Node.js dependencies
RUN npm ci --production=false

# Create Python virtual environment and install dependencies
RUN python3.11 -m venv /app/.venv \
    && /app/.venv/bin/pip install --upgrade pip \
    && /app/.venv/bin/pip install -r requirements.txt

# Copy application code
COPY . .

# Note: Railway environment variables are available at runtime, but for Expo builds
# we need EXPO_PUBLIC_* variables at build time. These should be set in Railway's
# environment variables, but they may not be available during Docker build.
# The build will proceed, but if these are missing, the app will show an error at runtime.
# Check for them and warn, but don't fail the build.
RUN node scripts/validate-expo-env.js || echo "⚠️  WARNING: EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY not set. The app will show an error at runtime. Set these in Railway Dashboard → Your Service → Variables and redeploy."

# Build server and Expo static assets
RUN npm run server:build && npm run expo:static:build

# Expose port
EXPOSE 5000

# Start the server
CMD ["npm", "run", "server:prod"]

