#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

console.log('Verifying Expo export bundles...\n');

const distDir = path.resolve(process.cwd(), 'dist');
const requiredBundles = [
  // Check for expo export structure: dist/_expo/static/js/[platform]/
  { path: path.join(distDir, '_expo', 'static', 'js', 'ios', 'index.bundle'), platform: 'ios', type: 'expo-export' },
  { path: path.join(distDir, '_expo', 'static', 'js', 'ios', 'bundle.js'), platform: 'ios', type: 'expo-export' },
  { path: path.join(distDir, '_expo', 'static', 'js', 'android', 'index.bundle'), platform: 'android', type: 'expo-export' },
  { path: path.join(distDir, '_expo', 'static', 'js', 'android', 'bundle.js'), platform: 'android', type: 'expo-export' },
  // Check for alternative structure: dist/bundles/[platform]-*.js
  { path: path.join(distDir, 'bundles'), platform: 'both', type: 'bundles-dir', isDir: true },
];

let foundBundles = [];
let missingBundles = [];

// Check if dist directory exists
if (!fs.existsSync(distDir)) {
  console.error('❌ ERROR: dist directory does not exist!');
  console.error('   Run: npm run expo:export');
  process.exit(1);
}

console.log(`✓ dist directory exists: ${distDir}\n`);

  // Check each required bundle path
  for (const bundle of requiredBundles) {
    if (bundle.isDir) {
      if (fs.existsSync(bundle.path)) {
        const files = fs.readdirSync(bundle.path);
        const platformFiles = files.filter(f => 
          (f.startsWith('ios-') || f.startsWith('android-')) && 
          (f.endsWith('.js') || f.endsWith('.bundle') || f.endsWith('.hbc'))
        );
        if (platformFiles.length > 0) {
          foundBundles.push({ ...bundle, files: platformFiles });
          console.log(`✓ Found bundles directory: ${bundle.path}`);
          platformFiles.forEach(f => console.log(`  - ${f}`));
        } else {
          missingBundles.push(bundle);
        }
      } else {
        missingBundles.push(bundle);
      }
    } else {
      if (fs.existsSync(bundle.path)) {
        const stats = fs.statSync(bundle.path);
        foundBundles.push({ ...bundle, size: stats.size });
        console.log(`✓ Found ${bundle.platform} bundle: ${bundle.path} (${(stats.size / 1024).toFixed(2)} KB)`);
      } else {
        missingBundles.push(bundle);
      }
    }
  }

// Check bundles directory for platform-specific files
const bundlesDir = path.join(distDir, 'bundles');
if (fs.existsSync(bundlesDir)) {
  const files = fs.readdirSync(bundlesDir);
  const iosBundles = files.filter(f => f.startsWith('ios-') && (f.endsWith('.js') || f.endsWith('.bundle') || f.endsWith('.hbc')));
  const androidBundles = files.filter(f => f.startsWith('android-') && (f.endsWith('.js') || f.endsWith('.bundle') || f.endsWith('.hbc')));
  
  if (iosBundles.length > 0) {
    console.log(`✓ Found iOS bundles in dist/bundles/:`);
    iosBundles.forEach(f => {
      const fullPath = path.join(bundlesDir, f);
      const stats = fs.statSync(fullPath);
      console.log(`  - ${f} (${(stats.size / 1024).toFixed(2)} KB)`);
    });
  }
  
  if (androidBundles.length > 0) {
    console.log(`✓ Found Android bundles in dist/bundles/:`);
    androidBundles.forEach(f => {
      const fullPath = path.join(bundlesDir, f);
      const stats = fs.statSync(fullPath);
      console.log(`  - ${f} (${(stats.size / 1024).toFixed(2)} KB)`);
    });
  }
  
  if (iosBundles.length === 0 && androidBundles.length === 0) {
    console.log(`⚠ dist/bundles/ exists but contains no platform bundles`);
  }
}

  // Check _expo directory structure
  const expoStaticDir = path.join(distDir, '_expo', 'static', 'js');
  if (fs.existsSync(expoStaticDir)) {
    console.log(`\n✓ Found _expo/static/js/ directory`);
    const platforms = fs.readdirSync(expoStaticDir, { withFileTypes: true })
      .filter(d => d.isDirectory())
      .map(d => d.name);
    
    for (const platform of platforms) {
      const platformDir = path.join(expoStaticDir, platform);
      const files = fs.readdirSync(platformDir);
      // Check for .hbc (Hermes bytecode), .bundle, or .js files
      const bundleFiles = files.filter(f => 
        f.includes('bundle') || f.endsWith('.js') || f.endsWith('.hbc') || f.startsWith('index-')
      );
      if (bundleFiles.length > 0) {
        console.log(`  ${platform}:`);
        bundleFiles.forEach(f => {
          const fullPath = path.join(platformDir, f);
          const stats = fs.statSync(fullPath);
          console.log(`    - ${f} (${(stats.size / 1024).toFixed(2)} KB)`);
        });
      }
    }
  }

// Determine if we have at least one bundle for each platform
let hasIosBundle = foundBundles.some(b => 
  b.platform === 'ios' || 
  b.platform === 'both'
);

let hasAndroidBundle = foundBundles.some(b => 
  b.platform === 'android' || 
  b.platform === 'both'
);

// Check bundles directory
if (fs.existsSync(bundlesDir)) {
  const bundleFiles = fs.readdirSync(bundlesDir);
  if (bundleFiles.some(f => f.startsWith('ios-'))) {
    hasIosBundle = true;
  }
  if (bundleFiles.some(f => f.startsWith('android-'))) {
    hasAndroidBundle = true;
  }
}

// Check _expo structure for bundles (including .hbc Hermes bytecode)
const iosExpoDir = path.join(distDir, '_expo', 'static', 'js', 'ios');
const androidExpoDir = path.join(distDir, '_expo', 'static', 'js', 'android');

if (fs.existsSync(iosExpoDir)) {
  const iosFiles = fs.readdirSync(iosExpoDir);
  if (iosFiles.some(f => f.includes('bundle') || f.endsWith('.js') || f.endsWith('.hbc') || f.startsWith('index-'))) {
    hasIosBundle = true;
  }
}

if (fs.existsSync(androidExpoDir)) {
  const androidFiles = fs.readdirSync(androidExpoDir);
  if (androidFiles.some(f => f.includes('bundle') || f.endsWith('.js') || f.endsWith('.hbc') || f.startsWith('index-'))) {
    hasAndroidBundle = true;
  }
}

// Check specifically for JavaScript bundles (preferred for Expo Go)
let hasIosJS = false;
let hasAndroidJS = false;

if (fs.existsSync(iosExpoDir)) {
  const iosFiles = fs.readdirSync(iosExpoDir);
  hasIosJS = iosFiles.some(f => (f.endsWith('.js') || f.includes('bundle')) && !f.endsWith('.hbc'));
}

if (fs.existsSync(androidExpoDir)) {
  const androidFiles = fs.readdirSync(androidExpoDir);
  hasAndroidJS = androidFiles.some(f => (f.endsWith('.js') || f.includes('bundle')) && !f.endsWith('.hbc'));
}

// Also check bundles directory
if (fs.existsSync(bundlesDir)) {
  const bundleFiles = fs.readdirSync(bundlesDir);
  if (!hasIosJS && bundleFiles.some(f => f.startsWith('ios-') && (f.endsWith('.js') || f.endsWith('.bundle')) && !f.endsWith('.hbc'))) {
    hasIosJS = true;
  }
  if (!hasAndroidJS && bundleFiles.some(f => f.startsWith('android-') && (f.endsWith('.js') || f.endsWith('.bundle')) && !f.endsWith('.hbc'))) {
    hasAndroidJS = true;
  }
}

console.log('\n--- Summary ---');
console.log(`iOS bundle: ${hasIosBundle ? '✓ Found' : '❌ Missing'}`);
console.log(`Android bundle: ${hasAndroidBundle ? '✓ Found' : '❌ Missing'}`);

if (hasIosJS) {
  console.log('iOS JavaScript bundle: ✓ Found (Expo Go compatible)');
} else if (hasIosBundle) {
  console.log('iOS bundle: ⚠ Found but only Hermes bytecode (.hbc) - Expo Go may not work');
}

if (hasAndroidJS) {
  console.log('Android JavaScript bundle: ✓ Found (Expo Go compatible)');
} else if (hasAndroidBundle) {
  console.log('Android bundle: ⚠ Found but only Hermes bytecode (.hbc) - Expo Go may not work');
}

if (!hasIosBundle || !hasAndroidBundle) {
  console.error('\n❌ ERROR: Missing required bundles!');
  if (!hasIosBundle) console.error('   - iOS bundle not found');
  if (!hasAndroidBundle) console.error('   - Android bundle not found');
  console.error('\nExpected locations:');
  console.error('  - dist/_expo/static/js/ios/index*.hbc, index.bundle, or bundle.js');
  console.error('  - dist/_expo/static/js/android/index*.hbc, index.bundle, or bundle.js');
  console.error('  - dist/bundles/ios-*.js, ios-*.bundle, or ios-*.hbc');
  console.error('  - dist/bundles/android-*.js, android-*.bundle, or android-*.hbc');
  console.error('\nRun: npm run expo:export');
  console.error('\nNOTE: For Expo Go compatibility, JavaScript bundles (.js or .bundle) are required.');
  console.error('      Set jsEngine: "jsc" in app.json to generate JavaScript bundles.');
  process.exit(1);
}

if (!hasIosJS || !hasAndroidJS) {
  console.warn('\n⚠ WARNING: Only Hermes bytecode (.hbc) bundles found.');
  console.warn('   Expo Go requires JavaScript bundles. Consider setting jsEngine: "jsc" in app.json');
  console.warn('   The app may work for standalone builds but not in Expo Go.');
  console.warn('   Build will continue, but Expo Go may crash when loading the app.');
}

console.log('\n✓ All bundles verified successfully!');
process.exit(0);

