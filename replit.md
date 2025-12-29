# StyleSync Mobile App

## Overview

StyleSync is an AI-powered mobile wardrobe management application built with Expo/React Native for iOS and Android. Users can organize their clothing items, generate AI-powered outfit suggestions, and plan daily looks. The application follows a client-server architecture with an Express.js backend and PostgreSQL database.

## User Preferences

Preferred communication style: Simple, everyday language.

**CRITICAL DEVELOPMENT RULES:**
- ALWAYS do complete research before implementing ANY feature
- NEVER rush or oversimplify backend logic
- NEVER assume what code does - read the actual original files completely first
- When user provides original code files, implement them EXACTLY line by line with no changes
- Do not summarize or simplify complex logic - implement it as written

## System Architecture

### Frontend Architecture
- **Framework**: Expo SDK 54 with React Native 0.81
- **Navigation**: React Navigation with bottom tab navigator and native stack navigators
- **State Management**: TanStack React Query for server state, local React state for UI
- **Styling**: Dual-theme system (Midnight dark + Quiet Luxury light) with token-based design
- **Key Libraries**: 
  - `expo-blur` for glass effects (dark theme)
  - `react-native-reanimated` for animations
  - `expo-secure-store` for secure token storage and theme persistence
  - `expo-web-browser` for OAuth flows

### Theme System (December 2025) - Editorial/Magazine Design
- **Context**: `client/contexts/ThemeContext.tsx` with SecureStore persistence
- **Design Philosophy**: High-end fashion editorial aesthetic (Vogue/luxury magazine style)
- **Themes**: 
  - `midnight`: Dark theme with obsidian (#050505) background, cream (#F5F5F0) text, charcoal (#121212) cards
  - `quietLuxury`: Light theme with paper (#FDFDFD) background, obsidian text, pure white cards
- **Color Palette**: Off-blacks/off-whites for luxury feel, gold (#D4AF37) accent, muted forest/crimson for success/error
- **Typography**: Serif fonts (Didot on iOS, serif on Android) for headers, wide letter-spacing for labels
- **Sharp Corners**: Minimal border-radius (0-12) for premium editorial feel
- **Key Files**: `client/constants/theme.ts` (PALETTE, THEMES, TYPOGRAPHY exports)
- **Hook**: `useTheme()` returns `{ isDark }` - use with `THEMES.midnight` or `THEMES.quietLuxury`
- **Screen Layouts**:
  - HomeScreen: 500px hero image with overlay, editorial navigation chips, "Curated For You" collections
  - CalendarScreen: Minimal date grid (rounded pills), lookbook-style day details with outfit preview
  - WardrobeScreen: Masonry 2-column layout with "THE ARCHIVE" branding, alternating heights (180/260px)

### Backend Architecture
- **Framework**: Express.js with TypeScript
- **Database**: PostgreSQL with Drizzle ORM
- **Authentication**: Custom Replit OAuth with PKCE flow, JWT tokens stored client-side
- **API Pattern**: RESTful endpoints under `/api/*` prefix
- **Schema**: Drizzle schema definitions in `shared/schema.ts` with Zod validation via `drizzle-zod`

### Project Structure
```
client/           # React Native/Expo frontend
  ├── components/ # Reusable UI components
  ├── screens/    # Screen components
  ├── navigation/ # React Navigation setup
  ├── lib/        # Auth client, query client
  └── hooks/      # Custom React hooks
server/           # Express.js backend
  ├── routes.ts   # API route definitions
  ├── storage.ts  # Database operations
  └── db.ts       # Database connection
shared/           # Shared code between client/server
  └── schema.ts   # Drizzle database schema
```

### Authentication Flow
1. User initiates login via `expo-web-browser`
2. Redirects to Replit OAuth with PKCE
3. Tokens stored in `expo-secure-store`
4. Axios interceptors automatically attach tokens to API requests
5. Auto-refresh mechanism for token expiration

### Database Schema
- `users`: User accounts linked to Replit Auth
- `sessions`: Server-side session storage
- `clothingItems`: User's wardrobe items with images, colors, materials, tags
- `savedOutfits`: Generated and saved outfit combinations
- `userPreferences`: User settings like model gender preference

## External Dependencies

### Required Environment Variables
- `DATABASE_URL`: PostgreSQL connection string
- `SESSION_SECRET`: Secret for session management
- `REPLIT_DOMAINS`: Allowed domains for CORS
- `ISSUER_URL`: OAuth issuer URL (defaults to Replit)

### Optional AI Integration Variables
- `AI_INTEGRATIONS_OPENAI_API_KEY`: For outfit generation
- `AI_INTEGRATIONS_OPENAI_BASE_URL`: OpenAI API endpoint
- `AI_INTEGRATIONS_GEMINI_API_KEY`: For color verification
- `OPENAI_API_KEY`: Direct OpenAI for vision API (image analysis)
- `RAPIDAPI_KEY`: For product search functionality

### Third-Party Services
- **Replit Auth**: Primary authentication provider
- **OpenAI**: AI-powered outfit generation and image analysis
- **Google Gemini**: Color verification for fashion products
- **RapidAPI**: Fashion product search integration
- **Open-Meteo**: Free weather API for location-based outfit suggestions

### Database
- PostgreSQL with connection pooling via `pg` driver
- Drizzle ORM for type-safe database operations
- Migrations managed via `drizzle-kit`

## Recent Features (December 2025)

### Parallel Outfit Generation (Desktop Pattern)
- **Endpoint**: `/api/outfits/generate` (requires `style` parameter)
- Frontend fires 6 parallel requests (one per style) like desktop version
- Each request completes in ~10-15 seconds instead of 60-90 seconds total
- Results appear progressively as each style completes
- Styles: Streetwear, Sporty, Minimal, Casual, Smart Casual, Formal
- Response format: `{ pieces, compatible, compatibilityReason, selectedItemsWithImages }`

### AI Image Analysis
- **Endpoint**: `/api/analyze-image`
- Uses OpenAI GPT-4o Vision to analyze clothing photos
- Auto-detects category, color, materials, and suggests item name
- Integrated into AddItemScreen with "Analyze with AI" button

### Weather-Based Outfit Suggestions
- **Service**: `server/weatherService.ts` using Open-Meteo API
- Requests user location via expo-location in GenerateScreen
- Includes weather context (temperature, conditions) in outfit generation prompts
- Graceful fallback when location is unavailable

### Wardrobe Analytics Dashboard
- **Endpoint**: `/api/analytics`
- **Screen**: `client/screens/AnalyticsScreen.tsx`
- Shows color distribution, category breakdown, material stats
- Displays outfit history and style preferences
- Accessible from Profile screen via "Wardrobe Analytics" menu item

### Smart Layer Detection (December 2025)
- **Helper**: `computeLayerPreference()` in `server/routes.ts`
- Auto-detects 2-layer outfit when user selects Outerwear without a Top
- AI automatically suggests complementary base layer (t-shirt/shirt) for jackets
- User can manually override layer count (1-3 layers) in UI
- Layers only apply to Tops category

### Open-Ended Style Guidelines (December 2025)
- Revamped from restrictive lists to inspiration briefs
- Old approach: "USE ONLY these fabrics/colors", signature piece lists, exhaustive avoid lists
- New approach: Evocative style descriptions that inspire AI creativity
- Each style now has:
  - **Brief**: 4-5 sentence inspiration capturing the aesthetic, silhouette, and vibe
  - **Avoid**: Single sentence for obvious style clashes
- AI uses its fashion knowledge to suggest on-trend pieces
- No more formulaic outputs (e.g., always getting "tailored trousers" for Minimal)
- Style field now requests concise 1-3 word fit/silhouette descriptions

### Color Coordination
- Extracts user's color palette from selected items
- AI prompt mentions user's colors for complementary suggestions
- AI suggestions complement user's existing item colors

### AI Suggestion Metadata Display
- Product cards now show AI-suggested color and material
- Format: "AI suggested: olive • canvas"
- Purple-themed styling matches app design
- Helps users understand what AI recommended vs what product was found

### Multi-Product Color Verification (December 2025)
- **File**: `server/fashionProductSearch.ts`
- Fixed critical issue where system settled for wrong-colored products
- New approach iterates through ALL products (up to 10) from search results
- Each product is checked against Gemini AI color verification
- First product that passes verification is returned
- Only falls back to first product if ALL fail verification
- Key functions:
  - `searchRealTimeProductsAll()`: Returns array of all Real-Time Search products
  - `findColorMatchingImage()`: Returns null if no image matches (instead of fallback)
- Cache is skipped for color-specific searches to prevent cache poisoning

### Style-Aware Product Search (December 2025)
- **New feature**: AI now includes a "style" field for each piece describing silhouette/fit/design features
- **Examples**: "minimalist low-top" for sneakers, "relaxed fit" for jeans, "slim fit" for shirts
- **AI prompt**: "Include a style field that describes the silhouette, fit, or distinctive design features that would help identify this specific product when shopping"
- **Search priority order** (7 levels):
  1. `style + material + color + item name` (e.g., "minimalist low-top leather white sneakers")
  2. `material + color + item name`
  3. `color + item name`
  4. `item name` only
  5. Style-specific generic with material
  6. Simple color + category
  7. Ultra-simple category fallback
- **API focus**: Exclusively using Real-Time Product Search API
- Style, material, and color are passed from AI response through to product search

### Pre-Generation System Improvements (December 2025)
- **Files**: `server/inspirationService.ts`, `server/preGenerateAllInspirations.ts`, `server/storage.ts`
- **Target**: 2 genders × 4 weather types × 4 occasions × 3 slots = 96 inspirations/day
- **Key improvements**:
  - **Independent category processing**: Each gender/weather/occasion combo runs separately
  - **Smart retry logic**: Auto-retry failed categories (2-3 attempts), skip completed ones
  - **Upsert support**: Safe re-runs without duplicate errors via `upsertDailyInspiration()`
  - **Progress tracking**: `getCohortStatus()` and `getIncompleteCohorts()` show complete vs missing
- **CLI Commands**:
  - `npx tsx server/preGenerateAllInspirations.ts` - Generate incomplete cohorts
  - `npx tsx server/preGenerateAllInspirations.ts --status` - Show current coverage
  - `npx tsx server/preGenerateAllInspirations.ts --force` - Regenerate all cohorts
  - `npx tsx server/preGenerateAllInspirations.ts --retry-failed` - Retry with extra attempts
- **Key function**: `generateSingleCohort()` - Independent cohort generation with exact match checks