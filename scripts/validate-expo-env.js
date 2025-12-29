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
  console.error('❌ ERROR: Missing required Expo environment variables:');
  missing.forEach(key => {
    console.error(`   - ${key}`);
  });
  console.error('\n📝 Set these in Railway Dashboard → Your Service → Variables');
  console.error('   These variables are needed at build time to be baked into the Expo bundle.\n');
  process.exit(1);
}

console.log('✅ All required Expo environment variables are set');
console.log(`   EXPO_PUBLIC_SUPABASE_URL: ${process.env.EXPO_PUBLIC_SUPABASE_URL ? '✓' : '✗'}`);
console.log(`   EXPO_PUBLIC_SUPABASE_ANON_KEY: ${process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ? '✓' : '✗'}`);

