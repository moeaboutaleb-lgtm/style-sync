# Style Sync

AI-powered wardrobe management app with outfit generation and fashion product search.

## Features

- 🎨 AI-powered outfit generation
- 📱 React Native mobile app (Expo)
- 🔐 Supabase authentication
- 🛍️ Fashion product search integration
- 📊 Wardrobe analytics and calendar
- 🖼️ Image analysis with AI

## Tech Stack

- **Frontend:** React Native (Expo), TypeScript
- **Backend:** Express.js, Node.js
- **Database:** PostgreSQL (via Supabase)
- **Auth:** Supabase Authentication
- **AI:** OpenAI (outfit generation), Google Gemini (image analysis)
- **ORM:** Drizzle ORM

## Quick Start

### Prerequisites

- Node.js 18+
- Python 3.11+ (for background removal)
- PostgreSQL database
- Supabase account

### Installation

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   - Copy `ENV_TEMPLATE.md` as reference
   - Create `.env` file with your credentials
   - See `SETUP.md` for detailed instructions

3. **Verify configuration:**
   ```bash
   npm run check:env
   ```

4. **Initialize database:**
   ```bash
   npm run db:push
   ```

5. **Start development server:**
   ```bash
   npm run server:dev
   ```

6. **Start Expo (in another terminal):**
   ```bash
   npm run expo:dev:local
   ```

## Documentation

- **[SETUP.md](SETUP.md)** - Complete setup guide
- **[DEPLOYMENT.md](DEPLOYMENT.md)** - Cloud deployment instructions
- **[GITHUB_SETUP.md](GITHUB_SETUP.md)** - GitHub repository setup
- **[MOBILE_CONNECTION.md](MOBILE_CONNECTION.md)** - Connecting Expo Go to dev server
- **[ENV_TEMPLATE.md](ENV_TEMPLATE.md)** - Environment variables template

## Project Structure

```
myb/
├── client/           # React Native Expo app
│   ├── screens/      # App screens
│   ├── components/   # Reusable components
│   ├── navigation/   # Navigation setup
│   └── lib/          # Utilities (API client, auth)
├── server/           # Express.js backend
│   ├── routes.ts     # API routes
│   ├── db.ts         # Database connection
│   └── storage.ts    # Database operations
├── shared/           # Shared types and schemas
│   └── schema.ts     # Drizzle ORM schema
└── scripts/          # Build and utility scripts
```

## Available Scripts

- `npm run dev` - Start both server and Expo
- `npm run server:dev` - Start backend server only
- `npm run expo:dev:local` - Start Expo development server
- `npm run db:push` - Push database schema
- `npm run check:env` - Verify environment variables
- `npm run server:build` - Build server for production
- `npm run server:prod` - Run production server

## Deployment

See [DEPLOYMENT.md](DEPLOYMENT.md) for detailed deployment instructions.

**Quick deploy to Railway:**
1. Push code to GitHub
2. Connect Railway to your repo
3. Set environment variables
4. Deploy!

## Environment Variables

See [ENV_TEMPLATE.md](ENV_TEMPLATE.md) for complete list.

**Required:**
- `DATABASE_URL` - PostgreSQL connection string
- `SUPABASE_URL` - Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY` - Supabase service role key

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## License

[Your License Here]

## Support

For issues and questions, please open an issue on GitHub.






