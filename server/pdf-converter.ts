import fs from "fs";
import path from "path";
import { execSync } from "child_process";

function findSofficePath(): string {
  try {
    const sofficePath = execSync('which soffice', { encoding: 'utf8' }).trim();
    return sofficePath;
  } catch {
    try {
      const result = execSync('find /nix -name "soffice" 2>/dev/null | head -1', { encoding: 'utf8' }).trim();
      return result;
    } catch {
      return '';
    }
  }
}

const sofficePath = findSofficePath();
if (sofficePath) {
  console.log(`📍 LibreOffice binary found at: ${sofficePath}`);
}

export async function convertDocxToPdf(
  inputPath: string,
  outputPath: string
): Promise<string> {
  try {
    if (!fs.existsSync(inputPath)) {
      throw new Error(`Input file not found: ${inputPath}`);
    }

    if (!sofficePath) {
      throw new Error("LibreOffice (soffice) binary not found");
    }

    const fileExt = path.extname(inputPath).toLowerCase();
    
    if (fileExt === '.pdf') {
      console.log(`📄 File is already a PDF: ${inputPath}`);
      if (inputPath !== outputPath) {
        await fs.promises.copyFile(inputPath, outputPath);
      }
      return outputPath;
    }

    const inputDir = path.dirname(inputPath);
    const outputDir = path.dirname(outputPath);
    
    console.log(`🔄 Converting to PDF: ${inputPath}`);
    
    const command = `"${sofficePath}" --headless --convert-to pdf --outdir "${outputDir}" "${inputPath}"`;
    execSync(command, { 
      stdio: 'pipe',
      timeout: 60000
    });

    const inputBasename = path.basename(inputPath, path.extname(inputPath));
    const generatedPdfPath = path.join(outputDir, `${inputBasename}.pdf`);
    
    if (!fs.existsSync(generatedPdfPath)) {
      throw new Error(`PDF file was not created: ${generatedPdfPath}`);
    }

    if (generatedPdfPath !== outputPath) {
      await fs.promises.rename(generatedPdfPath, outputPath);
    }
    
    console.log(`✅ PDF converted successfully: ${outputPath}`);
    return outputPath;
  } catch (error: any) {
    console.error("❌ Error converting to PDF:", error);
    throw new Error(`PDF conversion failed: ${error.message || error}`);
  }
}

export function generatePdfPath(originalFilePath: string): string {
  const dir = path.dirname(originalFilePath);
  const ext = path.extname(originalFilePath);
  const basename = path.basename(originalFilePath, ext);
  return path.join(dir, `${basename}.pdf`);
}
