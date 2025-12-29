import { readFileSync } from 'fs';
import { createInterface } from 'readline';
import { storage } from '../server/storage';
import { db } from '../server/db';
import { users } from '../shared/schema';
import { execSync } from 'child_process';
import { existsSync } from 'fs';
import { createClient } from '@supabase/supabase-js';

interface OldWardrobeItem {
  id: string;
  name: string;
  category: string;
  color: string | null;
  materials: string[];
  tags: string[];
  hasImage: boolean;
}

interface OldSavedOutfit {
  id: string;
  userId: string;
  date: string;
  outfitName: string;
  style: string;
  selectedItemIds: string[];
  aiSuggestedPieces: any[];
  createdAt: string;
  updatedAt: string;
}

interface WardrobeItemWithImage {
  id: string;
  imageUrl: string | null;
}

async function getUserInput(question: string): Promise<string> {
  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

async function getCurrentUserId(email?: string): Promise<string> {
  // List all users in database
  console.log('🔍 Querying database for users...');
  let allUsers;
  try {
    allUsers = await db.select().from(users);
    console.log(`📊 Found ${allUsers.length} user(s) in database`);
    if (allUsers.length > 0) {
      console.log('   Users:', allUsers.map(u => ({ id: u.id, email: u.email })));
    }
  } catch (error) {
    console.error('❌ Error querying users table:', error);
    throw error;
  }

  // Try to match by email if provided
  const envEmail = process.env.MIGRATE_USER_EMAIL;
  const targetEmail = envEmail || email;
  
  if (targetEmail) {
    const matchingUser = allUsers.find(u => 
      u.email?.toLowerCase() === targetEmail.toLowerCase()
    );
    
    if (matchingUser) {
      console.log(`✅ Found user: ${matchingUser.email} (ID: ${matchingUser.id})\n`);
      return matchingUser.id;
    }
    
    // User not in database, try to sync from Supabase
    console.log(`⚠️  User with email ${targetEmail} not found in database. Checking Supabase...`);
    
    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    
    if (supabaseUrl && supabaseServiceKey) {
      try {
        const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
          auth: {
            autoRefreshToken: false,
            persistSession: false,
          },
        });

        // Query Supabase for user by email
        const { data: { users: supabaseUsers }, error } = await supabaseAdmin.auth.admin.listUsers();
        
        if (error) {
          console.warn(`⚠️  Could not query Supabase: ${error.message}`);
        } else {
          const supabaseUser = supabaseUsers?.find(u => u.email?.toLowerCase() === targetEmail.toLowerCase());
          
          if (supabaseUser) {
            console.log(`✅ Found user in Supabase, syncing to database...`);
            
            // Sync user to database using Supabase user ID
            const syncedUser = await storage.upsertUser({
              id: supabaseUser.id,
              email: supabaseUser.email || targetEmail,
              firstName: supabaseUser.user_metadata?.first_name || 
                         supabaseUser.user_metadata?.full_name?.split(' ')[0] || 
                         null,
              lastName: supabaseUser.user_metadata?.last_name || 
                       (supabaseUser.user_metadata?.full_name?.split(' ').slice(1).join(' ') || null),
              profileImageUrl: supabaseUser.user_metadata?.avatar_url || 
                              supabaseUser.user_metadata?.picture || 
                              null,
            });
            
            console.log(`✅ Synced user to database: ${syncedUser.email} (ID: ${syncedUser.id})\n`);
            return syncedUser.id;
          } else {
            console.warn(`⚠️  User with email ${targetEmail} not found in Supabase either.`);
          }
        }
      } catch (error) {
        console.warn(`⚠️  Error querying Supabase: ${error}`);
      }
    } else {
      console.warn(`⚠️  SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY not set. Cannot sync from Supabase.`);
    }
    
    console.log(`\n⚠️  User with email ${targetEmail} not found. Showing all users...\n`);
  }
  
  if (allUsers.length === 0) {
    throw new Error(
      'No users found in database.\n' +
      'Please either:\n' +
      '  1. Log in to the app and make an API call to sync your account, OR\n' +
      '  2. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to auto-sync from Supabase'
    );
  }

  // Show all users and let user select
  console.log('\n📋 Available users in your database:');
  allUsers.forEach((u, i) => {
    console.log(`   ${i + 1}. ${u.email || 'No email'} (ID: ${u.id})`);
  });

  const userIndex = await getUserInput('\n👉 Enter the number of your user account: ');
  const selectedUser = allUsers[parseInt(userIndex) - 1];
  
  if (!selectedUser) {
    throw new Error('Invalid user selection');
  }

  console.log(`✅ Selected: ${selectedUser.email || 'No email'} (ID: ${selectedUser.id})\n`);
  return selectedUser.id;
}

async function migrateReplitData() {
  console.log('🚀 Starting Replit data migration...\n');

  // Check for DATABASE_URL
  if (!process.env.DATABASE_URL) {
    console.error('❌ DATABASE_URL environment variable is not set!\n');
    console.error('To connect to your Supabase database, set DATABASE_URL:');
    console.error('  export DATABASE_URL="postgresql://postgres:[PASSWORD]@[HOST]:5432/postgres"');
    console.error('\nYou can find your connection string in:');
    console.error('  Supabase Dashboard → Settings → Database → Connection string\n');
    process.exit(1);
  }

  // Check database connection
  try {
    console.log('🔌 Testing database connection...');
    await db.select().from(users).limit(1);
    console.log('✅ Database connection successful!\n');
  } catch (error) {
    console.error('❌ Failed to connect to database:', error);
    console.error('\nPlease verify your DATABASE_URL is correct.\n');
    process.exit(1);
  }

  try {
    // Extract zip file
    const zipPath = './juju-wardrobe-export.zip';
    if (!existsSync(zipPath)) {
      throw new Error(`Zip file not found: ${zipPath}`);
    }

    console.log('📦 Extracting zip file...');
    const extractDir = './.migration-temp';
    execSync(`unzip -o "${zipPath}" -d "${extractDir}"`, { stdio: 'inherit' });

    // Read manifest
    const manifestPath = `${extractDir}/manifest.json`;
    if (!existsSync(manifestPath)) {
      throw new Error('manifest.json not found in zip');
    }
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    console.log(`📋 Export info: ${manifest.itemCount} items, ${manifest.outfitCount} outfits`);
    console.log(`   Original user: ${manifest.email} (ID: ${manifest.userId})\n`);

    // Get current user ID
    const currentUserId = await getCurrentUserId(manifest.email);
    console.log(`✅ Using user ID: ${currentUserId}\n`);

    // Read wardrobe data
    const wardrobePath = `${extractDir}/wardrobe.json`;
    if (!existsSync(wardrobePath)) {
      throw new Error('wardrobe.json not found in zip');
    }
    const oldWardrobe: OldWardrobeItem[] = JSON.parse(
      readFileSync(wardrobePath, 'utf8')
    );

    // Read wardrobe with images
    const wardrobeWithImagesPath = `${extractDir}/wardrobe-with-images.json`;
    const wardrobeWithImages: WardrobeItemWithImage[] = existsSync(wardrobeWithImagesPath)
      ? JSON.parse(readFileSync(wardrobeWithImagesPath, 'utf8'))
      : [];

    // Create image map
    const imageMap = new Map<string, string>();
    wardrobeWithImages.forEach((item) => {
      if (item.imageUrl) {
        imageMap.set(item.id, item.imageUrl);
      }
    });

    // Read saved outfits
    const outfitsPath = `${extractDir}/saved-outfits.json`;
    if (!existsSync(outfitsPath)) {
      throw new Error('saved-outfits.json not found in zip');
    }
    const oldOutfits: OldSavedOutfit[] = JSON.parse(
      readFileSync(outfitsPath, 'utf8')
    );

    // Import wardrobe items and create ID mapping
    console.log('👕 Importing wardrobe items...');
    const idMapping = new Map<string, string>();

    for (const oldItem of oldWardrobe) {
      try {
        const newItem = await storage.createClothingItem(
          {
            name: oldItem.name,
            category: oldItem.category,
            source: 'user', // Required field
            imageUrl: imageMap.get(oldItem.id) || null,
            color: oldItem.color || null,
            materials: oldItem.materials || [],
            tags: oldItem.tags || [],
            isSelected: false,
          },
          currentUserId
        );

        idMapping.set(oldItem.id, newItem.id);
        console.log(`   ✓ ${oldItem.name} (${oldItem.id} → ${newItem.id})`);
      } catch (error) {
        console.error(`   ✗ Failed to import ${oldItem.name}:`, error);
      }
    }

    console.log(`\n✅ Imported ${idMapping.size} wardrobe items\n`);

    // Import saved outfits
    console.log('👔 Importing saved outfits...');
    let importedOutfits = 0;

    for (const oldOutfit of oldOutfits) {
      try {
        // Remap selectedItemIds to new IDs
        const remappedItemIds = oldOutfit.selectedItemIds
          .map((oldId) => idMapping.get(oldId))
          .filter((id): id is string => id !== undefined);

        await storage.createSavedOutfit(
          {
            date: oldOutfit.date,
            outfitName: oldOutfit.outfitName || null,
            style: oldOutfit.style,
            selectedItemIds: remappedItemIds,
            aiSuggestedPieces: oldOutfit.aiSuggestedPieces || [],
          },
          currentUserId
        );

        importedOutfits++;
        console.log(`   ✓ ${oldOutfit.outfitName || 'Untitled'} (${remappedItemIds.length} items mapped)`);
      } catch (error) {
        console.error(`   ✗ Failed to import outfit ${oldOutfit.outfitName}:`, error);
      }
    }

    console.log(`\n✅ Imported ${importedOutfits} saved outfits\n`);
    
    // Cleanup
    console.log('🧹 Cleaning up temporary files...');
    execSync(`rm -rf "${extractDir}"`, { stdio: 'inherit' });
    
    console.log('🎉 Migration completed successfully!');
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  }
}

// Run migration
migrateReplitData();

