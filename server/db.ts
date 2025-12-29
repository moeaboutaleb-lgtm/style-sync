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

// Resolve hostname to IPv4 and update connection string
function fixDatabaseUrlForIPv4(url: string): string {
  try {
    const urlObj = new URL(url);
    const hostname = urlObj.hostname;
    const port = urlObj.port || (urlObj.protocol === 'postgresql:' ? '5432' : '');
    
    console.log(`📊 Database connection info: ${hostname}:${port}`);
    
    // Check if hostname is already an IPv4 address
    if (/^\d+\.\d+\.\d+\.\d+$/.test(hostname)) {
      console.log('✅ Hostname is already an IPv4 address');
      return url;
    }
    
    // Check if hostname is an IPv6 address (in brackets)
    if (hostname.startsWith('[') && hostname.includes(':')) {
      console.error('❌ ERROR: DATABASE_URL contains IPv6 address. Railway does not support IPv6.');
      throw new Error('DATABASE_URL contains IPv6 address which Railway cannot connect to');
    }
    
    // Try to resolve hostname to IPv4 synchronously
    try {
      const addresses = dns.resolve4Sync(hostname);
      if (addresses.length > 0) {
        const ipv4Address = addresses[0];
        console.log(`✅ Resolved ${hostname} to IPv4: ${ipv4Address}`);
        
        // Replace hostname with IPv4 address in connection string
        urlObj.hostname = ipv4Address;
        const fixedUrl = urlObj.toString();
        console.log(`✅ Updated connection string to use IPv4 address`);
        return fixedUrl;
      }
    } catch (dnsError: any) {
      // If synchronous resolution fails, log warning but continue with original URL
      // The dns.setDefaultResultOrder should still help
      console.warn(`⚠️  Could not resolve ${hostname} to IPv4 synchronously:`, dnsError.message);
      console.warn(`⚠️  Will rely on dns.setDefaultResultOrder('ipv4first') for DNS resolution`);
    }
    
    // Check if using pooler (port 6543) or direct (port 5432)
    if (port === '6543' || hostname.includes('pooler.supabase.com')) {
      console.log('✅ Using Supabase connection pooler (should support IPv4)');
    } else if (port === '5432') {
      console.warn('⚠️  Using direct connection (port 5432). Consider using pooler (port 6543) for better compatibility.');
      console.warn('⚠️  To fix IPv6 issues, update Railway DATABASE_URL to use Supabase pooler:');
      console.warn('   Format: postgresql://postgres.[PROJECT-REF]:[PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres');
    }
    
    return url;
  } catch (error) {
    // If URL parsing fails or it's not a URL error, continue (might be a different format)
    if (error instanceof Error && error.message.includes('IPv6')) {
      throw error;
    }
    console.warn('⚠️  Could not parse DATABASE_URL for validation:', error);
    return url;
  }
}

const databaseUrl = fixDatabaseUrlForIPv4(process.env.DATABASE_URL);

// Use standard PostgreSQL driver with connection pooling for persistent servers
// This is much faster than the serverless driver for long-running Node.js apps
export const pool = new Pool({ 
  connectionString: databaseUrl,
  max: 20, // Maximum pool size
  idleTimeoutMillis: 30000, // Close idle connections after 30s
  connectionTimeoutMillis: 5000, // Timeout for acquiring connection
});

// Handle pool errors
pool.on('error', (err) => {
  console.error('Unexpected error on idle database client', err);
});

export const db = drizzle(pool, { schema });
