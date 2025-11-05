import { storage } from "../server/storage";
import { convertDocxToPdf, generatePdfPath } from "../server/pdf-converter";
import fs from "fs";

async function regeneratePdfs() {
  console.log("🔄 Starting PDF regeneration for all documents...");
  const allDocuments = await storage.getAllDocuments();
  let successCount = 0;
  let failCount = 0;

  for (const document of allDocuments) {
    const latestVersion = await storage.getLatestDocumentVersion(document.id);
    
    if (!latestVersion) {
      console.log(`⚠️  Skipping ${document.docName}: No version found`);
      continue;
    }

    if (latestVersion.pdfPath && fs.existsSync(latestVersion.pdfPath)) {
      console.log(`✅ Skipping ${document.docName}: PDF already exists`);
      continue;
    }

    if (!latestVersion.filePath || !fs.existsSync(latestVersion.filePath)) {
      console.log(`❌ Failed ${document.docName}: Original file not found at ${latestVersion.filePath}`);
      failCount++;
      continue;
    }

    try {
      const pdfPath = generatePdfPath(latestVersion.filePath);
      console.log(`🔄 Converting ${document.docName}...`);
      await convertDocxToPdf(latestVersion.filePath, pdfPath);
      
      await storage.updateDocumentVersion(latestVersion.id, {
        pdfPath: pdfPath
      });

      console.log(`✅ Successfully converted ${document.docName}`);
      successCount++;
    } catch (error: any) {
      console.error(`❌ Failed to convert ${document.docName}:`, error.message);
      failCount++;
    }
  }

  console.log(`\n✅ PDF regeneration complete!`);
  console.log(`   Successfully converted: ${successCount}`);
  console.log(`   Failed: ${failCount}`);
  console.log(`   Total documents: ${allDocuments.length}`);
}

regeneratePdfs().catch(console.error);
