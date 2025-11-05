import { exec } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);

export async function checkLibreOffice(): Promise<void> {
  try {
    const { stdout } = await execAsync("soffice --version 2>&1 || libreoffice --version 2>&1");
    const version = stdout.trim();
    
    if (version) {
      console.log(`✅ LibreOffice is installed: ${version}`);
    } else {
      throw new Error("LibreOffice version check returned empty response");
    }
  } catch (error: any) {
    console.error("❌ LibreOffice not found or not accessible!");
    console.error("   PDF conversion will not work without LibreOffice.");
    console.error("   Error:", error.message);
    throw new Error("LibreOffice dependency check failed. PDF conversion requires LibreOffice to be installed.");
  }
}

export async function checkDependencies(): Promise<void> {
  console.log("🔍 Checking system dependencies...");
  
  try {
    await checkLibreOffice();
    console.log("✅ All dependencies are available");
  } catch (error: any) {
    console.error("❌ Dependency check failed:", error.message);
    console.error("❌ FATAL: Cannot start server without required dependencies");
    console.error("   Please ensure LibreOffice is installed and accessible");
    process.exit(1);
  }
}
