# Testing Guide for StyleSync App

This guide covers how to test your Expo/React Native app with Express backend.

## Quick Start - Manual Testing

### 1. Start the Development Environment

**Option A: Run both frontend and backend together**
```bash
npm run all:dev
```

**Option B: Run separately**

Terminal 1 - Backend server:
```bash
npm run server:dev
```

Terminal 2 - Frontend (Expo):
```bash
npm run expo:dev
```

### 2. Test on Different Platforms

Once Expo starts, you'll see a QR code. You can test on:

- **iOS Simulator**: Press `i` in the Expo terminal
- **Android Emulator**: Press `a` in the Expo terminal  
- **Physical Device**: Scan QR code with Expo Go app (iOS/Android)
- **Web Browser**: Press `w` in the Expo terminal

### 3. Environment Setup

Make sure you have these environment variables set (check `.env` or your hosting platform):

**Required:**
- `DATABASE_URL` - PostgreSQL connection string
- `SESSION_SECRET` - Secret for session management
- `REPLIT_DOMAINS` - Allowed domains for CORS (if using Replit)

**Optional (for full functionality):**
- `AI_INTEGRATIONS_OPENAI_API_KEY` - For outfit generation
- `OPENAI_API_KEY` - For image analysis
- `AI_INTEGRATIONS_GEMINI_API_KEY` - For color verification
- `RAPIDAPI_KEY` - For product search

## Automated Testing Setup

### Unit Testing

#### 1. Install Testing Dependencies

```bash
npm install --save-dev jest @testing-library/react-native @testing-library/jest-native jest-expo @types/jest
```

#### 2. Create Jest Configuration

Create `jest.config.js`:

```javascript
module.exports = {
  preset: 'jest-expo',
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@unimodules/.*|unimodules|sentry-expo|native-base|react-native-svg)'
  ],
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  testMatch: ['**/__tests__/**/*.test.[jt]s?(x)', '**/?(*.)+(spec|test).[jt]s?(x)'],
  collectCoverageFrom: [
    'client/**/*.{ts,tsx}',
    'server/**/*.{ts}',
    '!**/*.d.ts',
    '!**/node_modules/**',
    '!**/__tests__/**'
  ]
};
```

#### 3. Create Jest Setup File

Create `jest.setup.js`:

```javascript
import '@testing-library/jest-native/extend-expect';

// Mock Expo modules
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

jest.mock('expo-constants', () => ({
  default: {
    expoConfig: {
      extra: {}
    }
  }
}));
```

#### 4. Add Test Scripts to package.json

Add these to your `scripts` section:

```json
{
  "scripts": {
    "test": "jest",
    "test:watch": "jest --watch",
    "test:coverage": "jest --coverage"
  }
}
```

### Example Test Files

#### Component Test Example

Create `client/components/__tests__/Button.test.tsx`:

```typescript
import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { Button } from '../Button';

describe('Button Component', () => {
  it('renders correctly', () => {
    const { getByText } = render(<Button title="Test Button" />);
    expect(getByText('Test Button')).toBeTruthy();
  });

  it('calls onPress when pressed', () => {
    const onPress = jest.fn();
    const { getByText } = render(<Button title="Press Me" onPress={onPress} />);
    
    fireEvent.press(getByText('Press Me'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
```

#### Hook Test Example

Create `client/hooks/__tests__/useTheme.test.ts`:

```typescript
import { renderHook } from '@testing-library/react-native';
import { useTheme } from '../useTheme';
import { ThemeProvider } from '../../contexts/ThemeContext';

describe('useTheme', () => {
  it('returns theme context', () => {
    const { result } = renderHook(() => useTheme(), {
      wrapper: ThemeProvider
    });
    
    expect(result.current).toHaveProperty('isDark');
  });
});
```

#### Server/API Test Example

Create `server/__tests__/routes.test.ts`:

```typescript
import request from 'supertest';
import express from 'express';
import { registerRoutes } from '../routes';

describe('API Routes', () => {
  let app: express.Application;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    registerRoutes(app);
  });

  it('GET /api/health should return 200', async () => {
    const response = await request(app).get('/api/health');
    expect(response.status).toBe(200);
  });
});
```

For server tests, you'll also need:

```bash
npm install --save-dev supertest @types/supertest
```

### Integration Testing

#### E2E Testing with Detox (Recommended for React Native)

1. Install Detox:
```bash
npm install --save-dev detox
npm install --save-dev jest-circus
```

2. Create `.detoxrc.js`:

```javascript
module.exports = {
  testRunner: {
    args: {
      '$0': 'jest',
      config: 'e2e/jest.config.js'
    },
    jest: {
      setupTimeout: 120000
    }
  },
  apps: {
    'ios.debug': {
      type: 'ios.app',
      binaryPath: 'ios/build/Build/Products/Debug-iphonesimulator/YourApp.app',
      build: 'xcodebuild -workspace ios/YourApp.xcworkspace -scheme YourApp -configuration Debug -sdk iphonesimulator -derivedDataPath ios/build'
    },
    'android.debug': {
      type: 'android.apk',
      binaryPath: 'android/app/build/outputs/apk/debug/app-debug.apk',
      build: 'cd android && ./gradlew assembleDebug assembleAndroidTest -DtestBuildType=debug',
      reversePorts: [8081]
    }
  },
  devices: {
    simulator: {
      type: 'ios.simulator',
      device: {
        type: 'iPhone 14'
      }
    },
    emulator: {
      type: 'android.emulator',
      device: {
        avdName: 'Pixel_4_API_30'
      }
    }
  },
  configurations: {
    'ios.sim.debug': {
      device: 'simulator',
      app: 'ios.debug'
    },
    'android.emu.debug': {
      device: 'emulator',
      app: 'android.debug'
    }
  }
};
```

## Testing Checklist

### Manual Testing Checklist

#### Authentication Flow
- [ ] Login with Replit OAuth works
- [ ] Token is stored securely
- [ ] Auto-refresh on token expiration
- [ ] Logout clears session

#### Core Features
- [ ] Add clothing item with image
- [ ] AI image analysis works
- [ ] View wardrobe items
- [ ] Generate outfit suggestions (all 6 styles)
- [ ] Save outfits
- [ ] Calendar view displays saved outfits
- [ ] Analytics dashboard shows correct data

#### Theme System
- [ ] Theme switching works (Midnight ↔ Quiet Luxury)
- [ ] Theme persists after app restart
- [ ] All screens respect theme

#### Navigation
- [ ] Bottom tabs navigate correctly
- [ ] Stack navigation works
- [ ] Back button behavior is correct

#### API Integration
- [ ] Weather service fetches location
- [ ] Product search returns results
- [ ] Color verification works
- [ ] Outfit generation completes successfully

### Automated Testing Checklist

#### Unit Tests
- [ ] Component rendering
- [ ] Hook behavior
- [ ] Utility functions
- [ ] Theme context
- [ ] Navigation logic

#### Integration Tests
- [ ] API endpoints return correct data
- [ ] Database operations work
- [ ] Authentication flow
- [ ] Image upload/processing

#### E2E Tests (if using Detox)
- [ ] Complete user flows
- [ ] Cross-screen navigation
- [ ] Form submissions
- [ ] Error handling

## Running Tests

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage

# Run specific test file
npm test Button.test.tsx

# Run E2E tests (if configured)
detox test
```

## Debugging Tests

### Debug Jest Tests in VS Code

Create `.vscode/launch.json`:

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "type": "node",
      "request": "launch",
      "name": "Jest: current file",
      "program": "${workspaceFolder}/node_modules/.bin/jest",
      "args": ["${relativeFile}", "--runInBand"],
      "console": "integratedTerminal",
      "internalConsoleOptions": "neverOpen"
    }
  ]
}
```

## Performance Testing

### React Native Performance Monitor

Enable performance monitoring in development:

```typescript
// In App.tsx or index.js
if (__DEV__) {
  require('react-native-performance-monitor').default();
}
```

### Backend Performance

Use tools like:
- `autocannon` or `artillery` for load testing
- `clinic.js` for Node.js profiling

## Continuous Integration

### GitHub Actions Example

Create `.github/workflows/test.yml`:

```yaml
name: Tests

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
      
      - run: npm ci
      - run: npm run check:types
      - run: npm run lint
      - run: npm test -- --coverage
```

## Tips

1. **Mock External Services**: Always mock API calls, database, and Expo modules in tests
2. **Test User Flows**: Focus on testing complete user journeys, not just isolated functions
3. **Snapshot Testing**: Use snapshot tests sparingly for UI components that rarely change
4. **Test Coverage**: Aim for 70-80% coverage, focusing on critical business logic
5. **Fast Tests**: Keep unit tests fast (<100ms each), use mocks for slow operations

## Troubleshooting

### Common Issues

**Expo modules not found in tests:**
- Add mocks in `jest.setup.js` for all Expo modules you use

**Navigation errors in tests:**
- Mock React Navigation: `jest.mock('@react-navigation/native', () => ({ ... }))`

**Async operations timing out:**
- Increase timeout: `jest.setTimeout(10000)`
- Use `waitFor` from testing library

**Database connection errors:**
- Use an in-memory database for tests (e.g., `better-sqlite3` for SQLite)
- Or mock database operations entirely






