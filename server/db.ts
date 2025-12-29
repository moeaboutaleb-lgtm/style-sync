import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from "@shared/schema";
import dns from 'dns';

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

// Force IPv4 DNS resolution to avoid ENETUNREACH errors on Railway
// Railway doesn't support IPv6 connections to external databases
if (typeof dns.setDefaultResultOrder === 'function') {
  dns.setDefaultResultOrder('ipv4first');
  console.log('✅ DNS resolution set to prefer IPv4');
} else {
  console.warn('⚠️  dns.setDefaultResultOrder not available (requires Node.js 17+). IPv6 issues may occur.');
}

// Validate and log connection string info
try {
  const urlObj = new URL(process.env.DATABASE_URL);
  const hostname = urlObj.hostname;
  const port = urlObj.port || (urlObj.protocol === 'postgresql:' ? '5432' : '');
  
  console.log(`📊 Database connection info: ${hostname}:${port}`);
  
  // Check if hostname is an IPv6 address (in brackets)
  if (hostname.startsWith('[') && hostname.includes(':')) {
    console.error('❌ ERROR: DATABASE_URL contains IPv6 address. Railway does not support IPv6.');
    console.error('📝 Solution: Update Railway DATABASE_URL to use Supabase connection pooler:');
    console.error('   Format: postgresql://postgres.[PROJECT-REF]:[PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres');
    console.error('   Or use the "Session mode" connection string from Supabase dashboard');
    throw new Error('DATABASE_URL contains IPv6 address which Railway cannot connect to');
  }
  
  // Check if using pooler (port 6543) or direct (port 5432)
  if (port === '6543' || hostname.includes('pooler.supabase.com')) {
    console.log('✅ Using Supabase connection pooler (should support IPv4)');
  } else if (port === '5432') {
    console.warn('⚠️  Using direct connection (port 5432). Consider using pooler (port 6543) for better compatibility.');
  }
} catch (error) {
  // If URL parsing fails or it's not a URL error, continue (might be a different format)
  if (error instanceof Error && error.message.includes('IPv6')) {
    throw error;
  }
  console.warn('⚠️  Could not parse DATABASE_URL for validation:', error);
}

// Use standard PostgreSQL driver with connection pooling for persistent servers
// This is much faster than the serverless driver for long-running Node.js apps
export const pool = new Pool({ 
  connectionString: process.env.DATABASE_URL,
  max: 20, // Maximum pool size
  idleTimeoutMillis: 30000, // Close idle connections after 30s
  connectionTimeoutMillis: 5000, // Timeout for acquiring connection
});

// Handle pool errors
pool.on('error', (err) => {
  console.error('Unexpected error on idle database client', err);
});

export const db = drizzle(pool, { schema });
