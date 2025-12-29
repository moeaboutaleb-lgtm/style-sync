# StyleSync Mobile App - Premium Design Guidelines

## Overview
AI-powered mobile wardrobe management app (Expo/React Native) for iOS and Android. Premium fashion app with dual-theme system designed to rival top-tier fashion apps like SSENSE, Farfetch, and Net-a-Porter.

---

## Design Philosophy

### Core Principles
1. **Clothing is the hero** - Images dominate, UI recedes
2. **Generous breathing room** - Double standard spacing (luxury apps use 2-3x normal margins)
3. **Restrained accents** - Follow 60/30/10 color rule
4. **Progressive disclosure** - Show less, reveal on interaction
5. **Premium motion** - Spring-based animations with deliberate timing

### Industry Benchmarks
- SSENSE: Dense, editorial, data-driven personalization
- Farfetch: Clean, intuitive, immersive product experience
- Net-a-Porter: Luxurious, refined, editorial-first

---

## Dual-Theme System

### Midnight Theme (Dark)
**Aesthetic**: Premium editorial, nightclub elegance, cinematic

```
Background: Deep charcoal gradient (#050509 → #14121C), NOT pure black
Text: Off-white (#F5F5F3) for warmth, NOT pure white
Secondary text: #A1A1AA (zinc-400)
Muted text: #71717A (zinc-500)

Cards: rgba(255,255,255,0.04) with subtle borders
Borders: rgba(255,255,255,0.08)

Accent: Purple #A855F7 - ONLY for primary CTAs and selected states
Secondary: Pink #EC4899 - sparingly for gradients

Glass effects: 60 blur, 3% opacity overlays
```

**Color Usage**:
- 60% Deep backgrounds
- 30% Card surfaces and borders
- 10% Accent colors (purple/pink)

### Quiet Luxury Theme (Light)
**Aesthetic**: High-end boutique, understated elegance, editorial sophistication

```
Background: Warm off-white (#FAF8F5 → #F5F3F0)
Text: Deep brown-black (#1A1815) for richness, NOT pure black
Secondary text: #4A4845 (warm gray)
Muted text: #9A9895

Cards: Pure white (#FFFFFF) with premium shadows
Borders: Warm gray (#E8E5E0), very subtle

Accent: Sage green #5C6B5E - sophisticated, natural
Secondary: Taupe #8B7355 - warm, luxurious
Gold: #B8A068 - premium highlights

Shadows: Ultra-soft (4-10% opacity, 12-32px blur)
```

**Color Usage**:
- 60% Cream/white backgrounds
- 30% Card surfaces with shadows
- 10% Sage/taupe accents

---

## Typography System

### Premium Type Scale
```
Hero:      40px / 700 / 52px line / -1.0 tracking
H1:        32px / 700 / 42px line / -0.5 tracking
H2:        24px / 600 / 32px line / -0.3 tracking
H3:        20px / 600 / 28px line / -0.2 tracking
H4:        17px / 600 / 24px line /  0.0 tracking
Body:      16px / 400 / 26px line / +0.2 tracking
BodySmall: 14px / 400 / 22px line / +0.1 tracking
Caption:   13px / 500 / 18px line / +0.2 tracking
Label:     11px / 600 / 14px line / +1.2 tracking / UPPERCASE
Button:    16px / 600 / 22px line / +0.5 tracking
```

### Typography Rules
- Line height: 150-160% for body text (luxury standard)
- Labels: Always uppercase with generous letter-spacing
- Headlines: Tight negative tracking for impact
- Never use pure black text on white - use warm near-black

---

## Spacing System (8pt Luxury Grid)

### Premium Spacing Scale (DOUBLED from standard)
```
2xs:  4px   (micro gaps)
xs:   8px   (icon-text gaps)
sm:  12px   (compact elements)
md:  16px   (standard spacing)
lg:  24px   (comfortable gaps)
xl:  32px   (section padding)
2xl: 40px   (large gaps)
3xl: 48px   (section breaks)
4xl: 64px   (major sections)
5xl: 80px   (hero spacing)
```

### Spacing Rules
- **Section gaps**: 48-64px between major sections
- **Screen padding**: 20-24px horizontal
- **Card padding**: 20-24px internal
- **List item gaps**: 16-20px
- **Icon-text gaps**: 12-16px

### Key Measurements
```
Screen horizontal padding: 20px (dark) / 24px (light)
Section gap: 48px (dark) / 56px (light)
Card border radius: 24px (dark) / 32px (light)
Button height: 56px (dark) / 58px (light)
Input height: 56px (dark) / 60px (light)
Tab bar height: 88px (dark) / 92px (light)
Logo max size: 72px
```

---

## Card Design

### Premium Card Principles
1. **Edge-to-edge images** - No padding around product photos
2. **Minimal chrome** - Info overlays or below, not cluttered
3. **Proper shadows** (light theme) or subtle borders (dark theme)
4. **Generous radius** - 24-32px for luxury feel

### Midnight Cards
```
Background: rgba(255,255,255,0.04)
Border: 1px rgba(255,255,255,0.08)
Border radius: 24px
Shadow: None (use borders for definition)
Padding: 20-24px (content areas only)
```

### Quiet Luxury Cards
```
Background: #FFFFFF
Border: None (shadows define edges)
Border radius: 32px
Shadow: 0 3px 12px rgba(26,24,21,0.06)
Padding: 24-28px (content areas only)
```

### Image Cards
```
Aspect ratio: 4:5 (portrait) for clothing
Border radius: 16-20px
Overlay info: Bottom gradient fade with text
No borders around images
```

---

## Animation & Motion

### Spring Configuration
```typescript
// Premium spring (default for interactions)
spring: {
  damping: 18,
  stiffness: 220,
  mass: 1.0
}

// Luxury spring (slower, more elegant)
springLuxury: {
  damping: 22-26,
  stiffness: 140-180,
  mass: 0.9-1.1
}

// Bouncy spring (selections, toggles)
springBouncy: {
  damping: 14,
  stiffness: 200,
  mass: 0.6
}
```

### Timing
```
Quick actions: 180ms
Standard transitions: 280ms
Slow reveals: 420ms
Stagger delay: 50ms between items
```

### Micro-interactions
- **Press states**: Scale to 0.97-0.98, spring back
- **List reveals**: Staggered fade + translateY(20px → 0)
- **Modal entry**: Fade + scale(0.95 → 1.0)
- **Tab switches**: Crossfade, 280ms
- **Haptics**: Light impact on selection, medium on success

---

## Component Patterns

### Buttons

**Primary (Gradient)**
```
Background: LinearGradient [accent, accentSecondary]
Height: 56-58px
Border radius: full (9999) or 16px
Shadow: accent glow (dark theme only)
Text: textInverse, 16px/600
```

**Secondary (Outline)**
```
Background: transparent or surfaceCard
Border: 1px accent
Height: 56-58px
Border radius: full or 16px
Text: accent color, 16px/600
```

**Ghost**
```
Background: backgroundSecondary
Border: none
Height: 48-52px
Border radius: 12px
Text: text color, 15px/500
```

### Inputs
```
Background: backgroundPrimary (dark) / surfaceCard (light)
Border: 1px border color
Border radius: 14-16px
Height: 56-60px
Padding: 16-20px horizontal
Placeholder: textMuted
Focus: accent border, subtle glow
```

### Pills/Chips
```
Active: accent background, textInverse
Inactive: backgroundSecondary, text
Height: 36-40px
Border radius: full
Padding: 12-20px horizontal
Gap between: 8-12px
```

---

## Layout Patterns

### Screen Structure
```
1. Safe area top padding
2. Header (if applicable)
3. Hero section (generous height)
4. Content sections (48-64px gaps)
5. Bottom padding (tabBar + extra)
```

### Hero Areas
- Full-bleed or generous side margins
- 60-80% viewport height for impact
- Minimal text overlay
- Edge-to-edge images

### Content Grids
- 2 columns for products (16px gap)
- Card width: (screenWidth - 56) / 2
- Staggered loading animation

### Lists
- Generous item spacing (20px+)
- Clear visual hierarchy
- Staggered reveal animation

---

## Icons & Assets

### Icon Usage
- Library: @expo/vector-icons (Feather, Ionicons)
- Sizes: 20px (small), 24px (medium), 28px (large)
- Color: Inherit from text or accent
- Touch target: Minimum 44x44px

### Logo
- Maximum size: 72px
- Flexible row layout (never overlap text)
- Centered or left-aligned in headers

### Images
- High resolution only
- Aspect ratio: 4:5 for clothing, 1:1 for avatars
- Lazy loading with placeholder
- Edge-to-edge in cards

---

## Critical Rules

### DO
- Use generous spacing (2x normal)
- Let images breathe (edge-to-edge)
- Apply shadows ONLY in light theme
- Use accents sparingly (10% of UI)
- Maintain 44pt minimum touch targets
- Use spring animations for all interactions
- Test both themes for consistency

### DON'T
- Use pure black (#000) or pure white (#FFF) for backgrounds
- Apply shadows in dark theme (use borders)
- Use gradients everywhere (reserve for CTAs)
- Crowd the UI with elements
- Use emojis anywhere
- Use small text (minimum 13px)
- Forget haptic feedback on interactions

---

## Screen-Specific Guidelines

### Home Screen
- Hero welcome with generous padding (40px top)
- Stats cards: 3 across, minimal design
- Quick actions: Full-width gradient buttons
- Recent items: 2-column grid with edge-to-edge images

### Wardrobe Screen
- Filter pills: Horizontal scroll, 48px from top
- Grid: 2 columns, 16px gap
- Cards: Image-first, info overlay at bottom
- Empty state: Large icon, generous spacing

### Generate Screen
- Item selection: Horizontal scroll cards
- Style chips: Centered wrap, generous gaps
- Generate button: Full-width gradient, bottom-fixed
- Results modal: Full-screen with close button

### Profile Screen
- Avatar: Centered, 100px with subtle shadow/border
- Stats row: 3 items with dividers
- Settings: Full-width rows with chevrons
- Section gaps: 48px minimum

### Calendar Screen
- Month header: Large, centered
- Day cells: 44x44px minimum
- Selected: Accent background
- Today: Accent border
- Outfit preview: Below calendar, card style
