/**
 * Migrate all data from local MongoDB to MongoDB Atlas
 */
require('dotenv').config();
const mongoose = require('mongoose');

// MongoDB Atlas connection string
const ATLAS_URI = "mongodb+srv://rvaran1997_db_user:bcS4NkirlQjTsiMR@cluster0.e7dwn37.mongodb.net/raghu_delivery?retryWrites=true&w=majority";

// Local connection (from .env)
const LOCAL_URI = process.env.MONGODB_URI;

console.log('📦 MongoDB Migration Tool');
console.log('='.repeat(60));
console.log(`Local DB: ${LOCAL_URI}`);
console.log(`Atlas DB: ${ATLAS_URI}`);
console.log('='.repeat(60) + '\n');

const migrate = async () => {
  let localConn, atlasConn;
  
  try {
    // Connect to both databases
    console.log('🔄 Connecting to local MongoDB...');
    localConn = await mongoose.connect(LOCAL_URI);
    console.log('✅ Connected to local DB');
    
    console.log('🔄 Connecting to MongoDB Atlas...');
    atlasConn = await mongoose.createConnection(ATLAS_URI);
    console.log('✅ Connected to Atlas DB\n');
    
    // Get all collections from local DB
    const collections = await localConn.connection.db.listCollections().toArray();
    
    console.log(`📋 Found ${collections.length} collections to migrate:\n`);
    
    let totalDocuments = 0;
    
    // Migrate each collection
    for (const collectionInfo of collections) {
      const collectionName = collectionInfo.name;
      const sourceCollection = localConn.connection.collection(collectionName);
      const targetCollection = atlasConn.collection(collectionName);
      
      // Get all documents
      const documents = await sourceCollection.find({}).toArray();
      
      if (documents.length > 0) {
        // Insert into Atlas
        await targetCollection.insertMany(documents);
        console.log(`✅ ${collectionName}: ${documents.length} documents migrated`);
        totalDocuments += documents.length;
      } else {
        console.log(`⏭️  ${collectionName}: 0 documents (skipped)`);
      }
    }
    
    console.log('\n' + '='.repeat(60));
    console.log(`✅ MIGRATION COMPLETE!`);
    console.log(`Total documents migrated: ${totalDocuments}`);
    console.log('='.repeat(60) + '\n');
    
    process.exit(0);
    
  } catch (err) {
    console.error('❌ Migration failed:', err.message);
    console.error(err);
    process.exit(1);
  }
};

migrate();
