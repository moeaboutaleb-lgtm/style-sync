# StyleSync Mobile App Developer Guide

This guide explains how to build a mobile app that connects to the StyleSync backend API. Follow this to recreate the same feature flow in your mobile application.

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Backend Setup](#backend-setup)
3. [Authentication Flow](#authentication-flow)
4. [API Reference](#api-reference)
5. [Feature Implementation Guide](#feature-implementation-guide)
6. [Data Models](#data-models)
7. [Error Handling](#error-handling)

---

## Project Overview

StyleSync is an AI-powered outfit creator with these core features:

| Feature | Description |
|---------|-------------|
| Virtual Wardrobe | Users add/manage clothing items with images, colors, materials, tags |
| AI Outfit Generation | AI suggests complementary pieces based on user's selected items and style |
| Product Search | Real products from retailers with images, prices, buy links |
| Outfit Calendar | Save outfits to specific dates |
| 6 Style Categories | Streetwear, Sporty, Minimal, Casual, Smart Casual, Formal |

### Tech Stack

- **Backend**: Node.js, Express, TypeScript
- **Database**: PostgreSQL (Drizzle ORM)
- **AI**: OpenAI GPT-4o-mini, Google Gemini Flash 2.5
- **Product APIs**: ASOS API, Real-Time Product Search (RapidAPI)

---

## Backend Setup

### Environment Variables Required

Below are ALL the environment variables needed to run the backend. Each section explains what the key does and how to obtain it.

---

#### 1. Database (PostgreSQL)

```env
DATABASE_URL=postgresql://user:password@host:5432/database
PGHOST=your-db-host.neon.tech
PGPORT=5432
PGUSER=your_username
PGPASSWORD=your_password
PGDATABASE=your_database_name
```

**How to get:** 
- **Neon (Recommended)**: Sign up at [neon.tech](https://neon.tech) → Create project → Copy connection string
- **Supabase**: [supabase.com](https://supabase.com) → New project → Settings → Database → Connection string
- **Railway**: [railway.app](https://railway.app) → New Project → Add PostgreSQL

---

#### 2. OpenAI API (AI Outfit Generation)

```env
AI_INTEGRATIONS_OPENAI_API_KEY=sk-proj-xxxxxxxxxxxxxxxxxxxxx
AI_INTEGRATIONS_OPENAI_BASE_URL=https://api.openai.com/v1
```

**What it does:** Powers the AI that generates outfit suggestions based on user's selected items and style preferences. Uses GPT-4o-mini model.

**How to get:**
1. Go to [platform.openai.com](https://platform.openai.com)
2. Sign up/Login
3. Navigate to API Keys section
4. Click "Create new secret key"
5. Copy the key (starts with `sk-proj-`)

**Cost:** ~$0.01-0.03 per outfit generation

---

#### 3. Google Gemini API (Color Verification)

```env
AI_INTEGRATIONS_GEMINI_API_KEY=AIzaSyxxxxxxxxxxxxxxxxxxxxxxxxx
AI_INTEGRATIONS_GEMINI_BASE_URL=https://generativelanguage.googleapis.com/v1beta
```

**What it does:** Uses Gemini Flash 2.5 vision model to verify that product images match the requested color. This ensures AI suggestions show the correct colored products.

**How to get:**
1. Go to [aistudio.google.com](https://aistudio.google.com)
2. Sign in with Google account
3. Click "Get API Key" in the top right
4. Create API key for new project
5. Copy the key (starts with `AIza`)

**Cost:** Free tier includes 60 requests/minute

---

#### 4. RapidAPI Key (Product Search)

```env
RAPIDAPI_KEY=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

**What it does:** Searches real fashion products from retailers (ASOS, Amazon, eBay, Walmart) to show in outfit suggestions with prices and buy links.

**How to get:**
1. Go to [rapidapi.com](https://rapidapi.com)
2. Create account
3. Subscribe to these APIs (both have free tiers):
   - **ASOS API**: [rapidapi.com/apidojo/api/asos2](https://rapidapi.com/apidojo/api/asos2)
   - **Real-Time Product Search**: [rapidapi.com/letscrape-6bRBa3QguO5/api/real-time-product-search](https://rapidapi.com/letscrape-6bRBa3QguO5/api/real-time-product-search)
4. Go to any subscribed API → Copy your `X-RapidAPI-Key` from the code snippets

**Cost:** 
- ASOS: 500 free requests/month, then ~$0.01/request
- Real-Time Product Search: 100 free requests/month

---

#### 5. Session & Security

```env
SESSION_SECRET=your-random-32-character-secret-string-here
```

**What it does:** Encrypts user session cookies. Must be a random string.

**How to generate:**
```bash
# Run this in terminal
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Or use: `openssl rand -hex 32`

---

#### 6. Authentication (OIDC Provider)

```env
REPLIT_DOMAINS=your-app.replit.app
ISSUER_URL=https://replit.com/oidc
REPL_ID=your-repl-id-here
```

**If using Replit Auth (default):**
- `REPLIT_DOMAINS`: Your Replit app URL (auto-set on Replit)
- `ISSUER_URL`: Always `https://replit.com/oidc`
- `REPL_ID`: Found in your Replit project settings

**If using your own OIDC provider (Auth0, Okta, etc.):**
- `ISSUER_URL`: Your provider's issuer URL
- Configure OAuth client with these redirect URIs:
  - `https://your-domain.com/api/callback` (web)
  - `exp://your-ip:8081` (Expo dev)
  - `your-app://auth-callback` (production mobile)

---

### Complete .env File Template

Copy this and fill in your values:

```env
# ===========================================
# DATABASE (PostgreSQL - Neon/Supabase/Railway)
# ===========================================
DATABASE_URL=postgresql://username:password@host:5432/database
PGHOST=your-host.neon.tech
PGPORT=5432
PGUSER=your_username
PGPASSWORD=your_password
PGDATABASE=your_database

# ===========================================
# OPENAI (Outfit Generation AI)
# Get key: https://platform.openai.com/api-keys
# ===========================================
AI_INTEGRATIONS_OPENAI_API_KEY=sk-proj-xxxxxxxxxxxxxxxxxxxxxxx
AI_INTEGRATIONS_OPENAI_BASE_URL=https://api.openai.com/v1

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
SESSION_SECRET=paste-your-generated-secret-here

# ===========================================
# AUTHENTICATION (Replit Auth or your OIDC)
# ===========================================
REPLIT_DOMAINS=your-app-domain.com
ISSUER_URL=https://replit.com/oidc
REPL_ID=your-repl-id
```

---

### Running the Backend

```bash
npm install
npm run db:push  # Initialize database
npm run dev      # Start server on port 5000
```

---

## Authentication Flow

The backend supports two authentication methods:

### Option A: Session-Based (Web)

For web applications using cookies/sessions.

```
1. Redirect user to: GET /api/login
2. User authenticates with OIDC provider
3. Callback redirects to: GET /api/callback
4. Session cookie is set automatically
5. All subsequent requests include session cookie
```

### Option B: Token-Based (Mobile) - RECOMMENDED FOR MOBILE

For mobile apps using Bearer tokens with PKCE security.

#### Step 1: Initiate Login

Open a browser/webview to:
```
GET /api/mobile/login?redirect_uri=your-app://auth-callback
```

**Allowed redirect URI schemes:**
- `exp://` (Expo development)
- `exps://` (Expo secure)
- `stylesync://` (Custom app scheme)

#### Step 2: Handle Callback

After user authenticates, your app receives:
```
your-app://auth-callback?code=ONE_TIME_CODE
```

#### Step 3: Exchange Code for Tokens

```http
POST /api/mobile/exchange
Content-Type: application/json

{
  "code": "ONE_TIME_CODE_FROM_CALLBACK"
}
```

**Response:**
```json
{
  "id_token": "eyJhbGciOiJSUzI1NiIs...",
  "access_token": "eyJhbGciOiJSUzI1NiIs...",
  "refresh_token": "dGhpcyBpcyBhIHJlZnJlc2g...",
  "expires_at": 1702847200
}
```

#### Step 4: Store Tokens Securely

Store tokens in secure storage (e.g., Keychain on iOS, EncryptedSharedPreferences on Android).

#### Step 5: Make Authenticated Requests

Include the `id_token` as a Bearer token:

```http
GET /api/wardrobe
Authorization: Bearer eyJhbGciOiJSUzI1NiIs...
```

#### Step 6: Refresh Expired Tokens

When token expires, refresh it:

```http
POST /api/mobile/refresh
Content-Type: application/json

{
  "refreshToken": "dGhpcyBpcyBhIHJlZnJlc2g..."
}
```

**Response:** Same format as token exchange.

---

## API Reference

All endpoints require authentication. Include either:
- Session cookie (web)
- `Authorization: Bearer {id_token}` header (mobile)

### User Endpoints

#### Get Current User

```http
GET /api/auth/user
```

**Response:**
```json
{
  "id": "user_123",
  "email": "user@example.com",
  "firstName": "John",
  "lastName": "Doe",
  "profileImageUrl": "https://..."
}
```

#### Logout (Web only)

```http
POST /api/logout
```

---

### Wardrobe Endpoints

#### Get All Items (Lite - No Images)

Use this for fast initial load.

```http
GET /api/wardrobe
```

**Response:**
```json
[
  {
    "id": "item_123",
    "name": "Blue Denim Jacket",
    "category": "Outerwear",
    "color": "Navy",
    "tags": ["casual", "fall"],
    "isSelected": false
  }
]
```

#### Get All Items (Full - With Images)

```http
GET /api/wardrobe/full
```

**Response:** Same as above but includes `imageUrl` field with base64 data.

#### Get Single Item Image (Lazy Load)

```http
GET /api/wardrobe/:id/image
```

**Response:**
```json
{
  "imageUrl": "data:image/png;base64,..."
}
```

#### Add New Item

```http
POST /api/wardrobe
Content-Type: application/json

{
  "name": "Blue Denim Jacket",
  "category": "Outerwear",
  "color": "Navy",
  "materials": ["Denim", "Cotton"],
  "imageUrl": "https://example.com/jacket.jpg",
  "tags": ["casual", "fall"]
}
```

**Valid Categories:** `Tops`, `Bottoms`, `Shoes`, `Outerwear`, `Accessories`, `Dresses`

**Valid Colors:** `Black`, `White`, `Navy`, `Gray`, `Beige`, `Brown`, `Red`, `Blue`, `Green`, `Pink`, `Yellow`, `Purple`

**Response:** Created item object.

#### Toggle Item Selection

```http
PATCH /api/wardrobe/:id/toggle
```

**Response:**
```json
{
  "id": "item_123",
  "isSelected": true
}
```

#### Set Multiple Selections

```http
PATCH /api/wardrobe/selection
Content-Type: application/json

{
  "selectedIds": ["item_123", "item_456"]
}
```

#### Update Item Tags

```http
PATCH /api/wardrobe/:id/tags
Content-Type: application/json

{
  "tags": ["casual", "summer", "favorite"]
}
```

#### Delete Item

```http
DELETE /api/wardrobe/:id
```

#### Clear All Items

```http
DELETE /api/wardrobe
```

---

### Outfit Generation Endpoints

#### Generate Outfit Suggestions

This is the main AI feature.

```http
POST /api/outfits/generate
Content-Type: application/json

{
  "selectedItems": [
    {
      "id": "item_123",
      "name": "Blue Hoodie",
      "category": "Tops",
      "source": "wardrobe",
      "isSelected": true,
      "color": "Navy",
      "materials": ["Cotton", "Polyester"]
    }
  ],
  "style": "Streetwear",
  "gender": "male",
  "desiredLayerCount": 2
}
```

**Parameters:**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| selectedItems | array | Yes | Items user selected from wardrobe (max 20) |
| style | string | Yes | One of: `Streetwear`, `Sporty`, `Minimal`, `Casual`, `Smart Casual`, `Formal` |
| gender | string | Yes | `male` or `female` |
| desiredLayerCount | number | No | 1-3 top layers (optional) |

**Response:**
```json
{
  "userPieces": [
    {
      "name": "Blue Hoodie",
      "category": "Tops",
      "imageUrl": "data:image/png;base64,...",
      "isUserSelected": true
    }
  ],
  "suggestions": [
    {
      "name": "Men's Olive Cargo Pants",
      "category": "Bottoms",
      "color": "olive",
      "material": "Cotton",
      "imageUrl": "https://images.asos.com/...",
      "buyUrl": "https://www.asos.com/product/123",
      "price": "$45.00",
      "brand": "ASOS Design"
    },
    {
      "name": "Men's White Chunky Sneakers",
      "category": "Shoes",
      "color": "white",
      "material": "Leather",
      "imageUrl": "https://images.asos.com/...",
      "buyUrl": "https://www.asos.com/product/456",
      "price": "$89.00",
      "brand": "Nike"
    }
  ],
  "style": "Streetwear",
  "compatibility": {
    "compatible": true,
    "reason": "Items work well together"
  }
}
```

---

### Saved Outfits Endpoints

#### Get All Saved Outfits

```http
GET /api/outfits
```

**Response:**
```json
[
  {
    "id": "outfit_123",
    "date": "2024-12-15",
    "selectedItemIds": ["item_123", "item_456"],
    "suggestions": [...]
  }
]
```

#### Get Outfit for Specific Date

```http
GET /api/outfits/date/:date
```

Example: `GET /api/outfits/date/2024-12-15`

#### Save Outfit to Date

```http
POST /api/outfits
Content-Type: application/json

{
  "date": "2024-12-15",
  "selectedItemIds": ["item_123", "item_456"],
  "suggestions": [
    {
      "name": "Cargo Pants",
      "category": "Bottoms",
      "imageUrl": "https://...",
      "buyUrl": "https://...",
      "price": "$45.00"
    }
  ]
}
```

#### Update Saved Outfit

```http
PATCH /api/outfits/:id
Content-Type: application/json

{
  "selectedItemIds": ["item_789"],
  "suggestions": [...]
}
```

#### Delete Saved Outfit

```http
DELETE /api/outfits/:id
```

---

### User Preferences Endpoints

#### Get Preferences

```http
GET /api/preferences
```

**Response:**
```json
{
  "modelGender": "female"
}
```

#### Update Preferences

```http
PATCH /api/preferences
Content-Type: application/json

{
  "modelGender": "male"
}
```

---

### Image Processing Endpoints

#### Scrape Image from URL

Extract product image from a shopping website.

```http
POST /api/scrape-image
Content-Type: application/json

{
  "url": "https://www.nike.com/product/air-max"
}
```

**Response:**
```json
{
  "imageUrl": "https://static.nike.com/..."
}
```

#### Remove Image Background

```http
POST /api/remove-background
Content-Type: application/json

{
  "image": "data:image/png;base64,..."
}
```

**Response:**
```json
{
  "image": "data:image/png;base64,..."
}
```

Note: Processing takes 2-10 seconds.

#### Analyze Clothing Image (AI)

```http
POST /api/analyze-clothing
Content-Type: application/json

{
  "image": "data:image/png;base64,..."
}
```

**Response:**
```json
{
  "name": "Black Leather Jacket",
  "category": "Outerwear",
  "materials": ["Leather", "Polyester"]
}
```

---

## Feature Implementation Guide

### 1. Wardrobe Screen

**Flow:**
1. On screen load, call `GET /api/wardrobe` (lite version)
2. Display items in a grid with name, category, color badge
3. Lazy load images: when item becomes visible, call `GET /api/wardrobe/:id/image`
4. Cache images locally after loading

**Add Item Flow:**
1. User enters name, selects category
2. Optionally: paste URL → call `POST /api/scrape-image` → get image
3. Optionally: take photo → call `POST /api/analyze-clothing` → auto-fill name/category
4. Optionally: call `POST /api/remove-background` on image
5. Select color from palette
6. Call `POST /api/wardrobe` to save

### 2. Outfit Generation Screen

**Flow:**
1. User selects items from wardrobe (toggle selection)
2. User picks a style (Streetwear, Formal, etc.)
3. Optionally: expand layer options (1-3 layers)
4. Call `POST /api/outfits/generate`
5. Display results:
   - User's selected items (with their images)
   - AI suggestions (with product images, prices, buy links)
6. Make product images/cards tappable → open `buyUrl` in browser

**UI Recommendations:**
- Show loading state (generation takes 3-10 seconds)
- Display style compatibility warning if returned
- Make "Buy" buttons prominent on suggested items

### 3. Style Selection

Offer these 6 styles with visual differentiation:

| Style | Description | Icon Suggestion |
|-------|-------------|-----------------|
| Streetwear | Urban, oversized, sneakers | Skateboard |
| Sporty | Athletic, performance | Running shoe |
| Minimal | Clean, neutral, simple | Circle |
| Casual | Relaxed everyday | T-shirt |
| Smart Casual | Polished but comfortable | Blazer |
| Formal | Business, elegant | Tie |

### 4. Calendar Screen

**Flow:**
1. Display calendar grid
2. Dates with saved outfits show indicator
3. Tap date → call `GET /api/outfits/date/:date`
4. Display saved outfit or empty state
5. "Save Today's Outfit" → call `POST /api/outfits`

### 5. Gender Toggle

- Store preference locally AND on server
- Call `PATCH /api/preferences` when changed
- This affects which products are searched (men's vs women's)

---

## Data Models

### ClothingItem

```typescript
interface ClothingItem {
  id: string;
  name: string;
  category: "Tops" | "Bottoms" | "Shoes" | "Outerwear" | "Accessories" | "Dresses";
  imageUrl?: string | null;
  color?: string | null;
  materials?: string[];
  tags?: string[];
  isSelected: boolean;
}
```

### OutfitSuggestion

```typescript
interface OutfitSuggestion {
  name: string;
  category: string;
  color?: string;
  material?: string;
  imageUrl: string;
  buyUrl: string;
  price: string;
  brand?: string;
}
```

### GenerateOutfitRequest

```typescript
interface GenerateOutfitRequest {
  selectedItems: Array<{
    id: string;
    name: string;
    category: string;
    source: string;
    isSelected: boolean;
    color?: string | null;
    materials?: string[];
  }>;
  style: "Streetwear" | "Sporty" | "Minimal" | "Casual" | "Smart Casual" | "Formal";
  gender: "male" | "female";
  desiredLayerCount?: 1 | 2 | 3;
}
```

### GenerateOutfitResponse

```typescript
interface GenerateOutfitResponse {
  userPieces: Array<{
    name: string;
    category: string;
    imageUrl?: string;
    isUserSelected: boolean;
  }>;
  suggestions: OutfitSuggestion[];
  style: string;
  compatibility: {
    compatible: boolean;
    reason: string;
  };
}
```

---

## Error Handling

### HTTP Status Codes

| Code | Meaning |
|------|---------|
| 200 | Success |
| 201 | Created |
| 400 | Bad request (invalid input) |
| 401 | Unauthorized (missing/invalid token) |
| 404 | Not found |
| 422 | Validation error (check response body) |
| 500 | Server error |
| 503 | Service unavailable (AI not configured) |

### Error Response Format

```json
{
  "error": "Human-readable error message",
  "message": "Additional details (optional)"
}
```

### Common Errors

**401 Unauthorized:**
- Token expired → call `/api/mobile/refresh`
- Token invalid → re-authenticate

**422 Validation Error:**
- Check request body matches expected format
- Ensure required fields are present

**503 AI Service Not Configured:**
- Backend missing OpenAI API key
- Contact backend administrator

---

## Mobile App Architecture Recommendations

### State Management

```
AuthState
  - isAuthenticated: boolean
  - tokens: { idToken, accessToken, refreshToken, expiresAt }
  - user: User | null

WardrobeState
  - items: ClothingItem[]
  - selectedIds: Set<string>
  - isLoading: boolean

OutfitState
  - currentStyle: string
  - layerCount: number
  - generatedOutfit: GenerateOutfitResponse | null
  - isGenerating: boolean
```

### API Client Setup

```typescript
// Example with Axios
const api = axios.create({
  baseURL: 'https://your-backend.com',
  timeout: 30000, // Outfit generation can take time
});

// Add auth interceptor
api.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle token refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      const newTokens = await refreshTokens();
      if (newTokens) {
        error.config.headers.Authorization = `Bearer ${newTokens.idToken}`;
        return api.request(error.config);
      }
    }
    throw error;
  }
);
```

---

## Quick Start Checklist

- [ ] Set up authentication flow with `/api/mobile/login`
- [ ] Implement secure token storage
- [ ] Add auth interceptor to API client
- [ ] Build wardrobe list with lazy image loading
- [ ] Build add item form with category/color pickers
- [ ] Implement item selection toggle
- [ ] Build style selector (6 options)
- [ ] Implement outfit generation with loading state
- [ ] Display AI suggestions with buy links
- [ ] Add calendar for saving outfits
- [ ] Implement gender preference toggle

---

## Support

If you encounter issues:

1. Check the error response body for details
2. Verify your authentication token is valid
3. Ensure request body matches the documented format
4. Check that required environment variables are set on the backend

---

*Last updated: December 2024*
