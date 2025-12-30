# Environment Variables Template

Copy this to create your `.env` file. **Never commit `.env` to git!**

```env
# ===========================================
# DATABASE (PostgreSQL - Neon/Supabase/Railway)
# ===========================================
DATABASE_URL=postgresql://username:password@host:5432/database

# ===========================================
# SUPABASE (Authentication & Database)
# Get from: Supabase Dashboard → Settings → API
# ===========================================
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key-here
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here

# ===========================================
# OPENAI (Outfit Generation AI)
# Get key: https://platform.openai.com/api-keys
# ===========================================
AI_INTEGRATIONS_OPENAI_API_KEY=sk-proj-xxxxxxxxxxxxxxxxxxxxxxx
AI_INTEGRATIONS_OPENAI_BASE_URL=https://api.openai.com/v1
OPENAI_API_KEY=sk-proj-xxxxxxxxxxxxxxxxxxxxxxx

# ===========================================
# GOOGLE GEMINI (Color Verification Vision AI)
# Get key: https://aistudio.google.com/apikey
# ===========================================
AI_INTEGRATIONS_GEMINI_API_KEY=AIzaSyxxxxxxxxxxxxxxxxxxxxxxxxx
AI_INTEGRATIONS_GEMINI_BASE_URL=https://generativelanguage.googleapis.com/v1beta

# ===========================================
# RAPIDAPI (Fashion Product Search)
# Get key: https://rapidapi.com
# Subscribe to: ASOS API + Real-Time Product Search
# ===========================================
RAPIDAPI_KEY=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

# ===========================================
# SESSION (Generate random 32+ char string)
# Generate: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
# ===========================================
SESSION_SECRET=your-random-32-character-secret-string-here

# ===========================================
# SERVER CONFIGURATION
# ===========================================
PORT=5000
NODE_ENV=development

# ===========================================
# EXPO CONFIGURATION (For Mobile Development)
# Set your local IP address for Expo Go connection
# Find with: ipconfig getifaddr en0 (macOS) or ipconfig (Windows)
# ===========================================
LOCAL_IP=192.168.1.100
EXPO_PUBLIC_LOCAL_IP=192.168.1.100

# ===========================================
# CLOUD DEPLOYMENT (Set after deploying to Railway/Render/etc)
# ===========================================
# EXPO_PUBLIC_DOMAIN=https://your-app.railway.app

# ===========================================
# REPLIT (Optional - if using Replit deployment)
# ===========================================
# REPLIT_DOMAINS=your-app.replit.app
# ISSUER_URL=https://replit.com/oidc
# REP_ID=your-repl-id
```

## Quick Setup

1. Copy the template above
2. Create `.env` file in the project root
3. Fill in your actual values
4. Never commit `.env` to git (it's in `.gitignore`)



