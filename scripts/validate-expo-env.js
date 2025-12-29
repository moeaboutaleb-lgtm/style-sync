#!/usr/bin/env node
/**
 * Validates that required Expo environment variables are set before building
 */

const required = [
  'EXPO_PUBLIC_SUPABASE_URL',
  'EXPO_PUBLIC_SUPABASE_ANON_KEY',
];

const missing = required.filter(key => !process.env[key]);

if (missing.length > 0) {
  console.warn('⚠️  WARNING: Missing Expo environment variables:');
  missing.forEach(key => {
    console.warn(`   - ${key}`);
  });
  console.warn('\n📝 Set these in Railway Dashboard → Your Service → Variables');
  console.warn('   These variables are needed at build time to be baked into the Expo bundle.');
  console.warn('   The build will proceed, but the app will show an error at runtime if these are missing.\n');
  // Don't exit - allow build to proceed
} else {
  console.log('✅ All required Expo environment variables are set');
  console.log(`   EXPO_PUBLIC_SUPABASE_URL: ${process.env.EXPO_PUBLIC_SUPABASE_URL ? '✓' : '✗'}`);
  console.log(`   EXPO_PUBLIC_SUPABASE_ANON_KEY: ${process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ? '✓' : '✗'}`);
}

