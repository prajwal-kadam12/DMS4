import { storage } from "./storage";
import fs from "fs";
import path from "path";

const USERS_BACKUP_FILE = path.join(process.cwd(), "server/users-backup.json");

interface UserBackup {
  users: Array<{
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    role: string;
  }>;
  note: string;
  lastUpdated: string;
}

export async function initializeUsers() {
  try {
    if (!fs.existsSync(USERS_BACKUP_FILE)) {
      console.error("❌ User backup file not found. Users may not be initialized properly.");
      return;
    }

    const backupData: UserBackup = JSON.parse(
      fs.readFileSync(USERS_BACKUP_FILE, "utf-8")
    );

    if (!backupData.users || !Array.isArray(backupData.users)) {
      console.error("❌ Invalid user backup data format");
      return;
    }

    for (const userData of backupData.users) {
      const existingUser = await storage.getUserByEmail(userData.email);
      
      if (!existingUser) {
        console.log(`🔧 Creating missing user: ${userData.email}`);
        
        await storage.upsertUser({
          email: userData.email,
          password: userData.password,
          firstName: userData.firstName,
          lastName: userData.lastName,
          role: userData.role,
        });
        
        console.log(`✅ User created: ${userData.email}`);
      }
    }
    
    console.log("👥 User initialization complete");
  } catch (error) {
    console.error("❌ Error initializing users:", error);
    throw error;
  }
}
