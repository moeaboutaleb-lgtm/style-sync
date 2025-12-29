#!/usr/bin/env node
/**
 * Start script for Railway that runs both Metro bundler and Express server
 * This allows Expo Go to connect to the cloud server
 */

const { spawn } = require('child_process');
const path = require('path');

console.log('Starting Metro bundler and Express server...');

// Start Metro bundler
const metro = spawn('npx', ['expo', 'start', '--no-dev', '--minify', '--localhost'], {
  cwd: process.cwd(),
  stdio: 'inherit',
  env: {
    ...process.env,
    EXPO_PUBLIC_DOMAIN: process.env.RAILWAY_PUBLIC_DOMAIN || process.env.EXPO_PUBLIC_DOMAIN,
  },
});

// Start Express server
const express = spawn('npm', ['run', 'server:prod'], {
  cwd: process.cwd(),
  stdio: 'inherit',
});

// Handle process exits
const cleanup = () => {
  console.log('Shutting down...');
  metro.kill();
  express.kill();
  process.exit(0);
};

process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);

metro.on('exit', (code) => {
  console.error(`Metro exited with code ${code}`);
  express.kill();
  process.exit(code || 1);
});

express.on('exit', (code) => {
  console.error(`Express exited with code ${code}`);
  metro.kill();
  process.exit(code || 1);
});

console.log('Both processes started. Metro on port 8081, Express on port 5000');

