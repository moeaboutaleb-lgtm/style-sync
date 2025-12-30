# Use Node.js 20 on Ubuntu base image
FROM ubuntu:22.04

# Install system dependencies
RUN apt-get update && apt-get install -y \
    curl \
    ca-certificates \
    gnupg \
    lsb-release \
    python3.11 \
    python3.11-dev \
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

# Pre-download the Fashion-CLIP weights during build to save time at runtime
# This also validates that the environment is set up correctly
RUN /app/.venv/bin/python3 -c "import sys; \
try: \
    from fashion_clip.model import FashionCLIP; \
    print('Imported from fashion_clip.model'); \
except ImportError: \
    from fashion_clip import FashionCLIP; \
    print('Imported from fashion_clip'); \
FashionCLIP('fashion-clip')"

# Copy application code
COPY . .

# Railway makes environment variables available during Docker builds
# We need to explicitly accept them as ARG and set as ENV for the build process
# This ensures they're available when Metro bundles the Expo app
ARG EXPO_PUBLIC_SUPABASE_URL
ARG EXPO_PUBLIC_SUPABASE_ANON_KEY
ARG EXPO_PUBLIC_DOMAIN
ARG RAILWAY_PUBLIC_DOMAIN

# Set as environment variables for the build process
ENV EXPO_PUBLIC_SUPABASE_URL=${EXPO_PUBLIC_SUPABASE_URL}
ENV EXPO_PUBLIC_SUPABASE_ANON_KEY=${EXPO_PUBLIC_SUPABASE_ANON_KEY}
ENV EXPO_PUBLIC_DOMAIN=${EXPO_PUBLIC_DOMAIN}
ENV RAILWAY_PUBLIC_DOMAIN=${RAILWAY_PUBLIC_DOMAIN}

# Validate and log environment variables (warn but don't fail)
RUN node scripts/validate-expo-env.js || echo "⚠️  WARNING: EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY not set. The app will show an error at runtime. Set these in Railway Dashboard → Your Service → Variables and redeploy."

# Build server and Expo static assets
RUN npm run server:build && npm run expo:static:build

# Expose port
EXPOSE 5000

# Start the server
CMD ["npm", "run", "server:prod"]

