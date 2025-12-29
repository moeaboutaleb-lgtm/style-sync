#!/usr/bin/env node
/**
 * Environment Variables Verification Script
 * Checks which required environment variables are set (without exposing values)
 */

// Load .env file if dotenv is available
try {
  require('dotenv').config();
} catch (e) {
  // dotenv not available, try to load manually or continue without it
  console.warn('⚠️  dotenv not found. Make sure to load .env file manually or set environment variables.');
}

const required = {
  critical: [
    'DATABASE_URL', // Throws error if missing
  ],
  core: [
    'SUPABASE_URL',
    'SUPABASE_SERVICE_ROLE_KEY',
    'AI_INTEGRATIONS_OPENAI_API_KEY',
    'AI_INTEGRATIONS_OPENAI_BASE_URL',
    'OPENAI_API_KEY',
    'RAPIDAPI_KEY',
  ],
  optional: [
    'AI_INTEGRATIONS_GEMINI_API_KEY',
    'AI_INTEGRATIONS_GEMINI_BASE_URL',
    'SESSION_SECRET',
    'PORT',
    'REPLIT_DOMAINS',
    'ISSUER_URL',
    'REPL_ID',
  ],
};

function checkEnvVars() {
  console.log('🔍 Checking Environment Variables...\n');
  
  let allGood = true;
  
  // Check critical (required)
  console.log('📋 CRITICAL (Required - app will fail without these):');
  const criticalMissing = [];
  required.critical.forEach(key => {
    const value = process.env[key];
    if (value) {
      console.log(`  ✅ ${key}: SET (${value.length} chars)`);
    } else {
      console.log(`  ❌ ${key}: MISSING`);
      criticalMissing.push(key);
      allGood = false;
    }
  });
  
  // Check core features
  console.log('\n📋 CORE FEATURES (Required for full functionality):');
  const coreMissing = [];
  required.core.forEach(key => {
    const value = process.env[key];
    if (value) {
      console.log(`  ✅ ${key}: SET (${value.length} chars)`);
    } else {
      console.log(`  ⚠️  ${key}: MISSING (feature will be disabled)`);
      coreMissing.push(key);
    }
  });
  
  // Check optional
  console.log('\n📋 OPTIONAL (Nice to have):');
  const optionalSet = [];
  required.optional.forEach(key => {
    const value = process.env[key];
    if (value) {
      console.log(`  ✅ ${key}: SET (${value.length} chars)`);
      optionalSet.push(key);
    } else {
      console.log(`  ⚪ ${key}: NOT SET (using defaults)`);
    }
  });
  
  // Summary
  console.log('\n' + '='.repeat(60));
  console.log('📊 SUMMARY:');
  console.log(`  Critical: ${required.critical.length - criticalMissing.length}/${required.critical.length} set`);
  console.log(`  Core: ${required.core.length - coreMissing.length}/${required.core.length} set`);
  console.log(`  Optional: ${optionalSet.length}/${required.optional.length} set`);
  
  if (criticalMissing.length > 0) {
    console.log('\n❌ CRITICAL ISSUES:');
    console.log(`   Missing: ${criticalMissing.join(', ')}`);
    console.log('   The app will NOT start without these variables.');
    allGood = false;
  }
  
  if (coreMissing.length > 0) {
    console.log('\n⚠️  WARNINGS:');
    console.log(`   Missing: ${coreMissing.join(', ')}`);
    console.log('   Some features will be disabled.');
  }
  
  if (allGood && coreMissing.length === 0) {
    console.log('\n✅ All environment variables are configured!');
  }
  
  console.log('\n' + '='.repeat(60));
  
  return { allGood, criticalMissing, coreMissing };
}

// Run check
const result = checkEnvVars();
process.exit(result.allGood ? 0 : 1);

