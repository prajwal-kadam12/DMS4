import type { Express, Request } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth, isAuthenticated } from "./localAuth";
import multer from "multer";
import path from "path";
import fs from "fs";
import { convertDocxToPdf, generatePdfPath } from "./pdf-converter";

// Configure multer for file uploads
const uploadDir = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storageEngine = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadDir);
  },
  filename: (_req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + "-" + file.originalname);
  },
});

const upload = multer({ 
  storage: storageEngine,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB limit
});

export async function registerRoutes(app: Express): Promise<Server> {
  // Auth middleware
  await setupAuth(app);

  // Auth routes
  app.get('/api/auth/user', isAuthenticated, async (req: any, res) => {
    try {
      const user = req.user;
      if (!user) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      res.json({
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
      });
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Document routes
  app.post("/api/documents", isAuthenticated, upload.single("file"), async (req: any, res) => {
    try {
      const userId = req.user.id;
      const user = await storage.getUser(userId);

      if (!user || user.role !== "creator") {
        return res.status(403).json({ message: "Only creators can create documents" });
      }

      if (!req.file) {
        return res.status(400).json({ message: "File is required" });
      }

      const { docName, docNumber, revisionNumber, duePeriod, preparerName, reasonForRevision } = req.body;

      // Create document
      const document = await storage.createDocument({
        docName,
        docNumber,
        revisionNumber: parseInt(revisionNumber) || 0,
        duePeriod: duePeriod || null,
        preparerName,
        reasonForRevision: reasonForRevision || null,
        creatorId: userId,
        status: "pending",
      });

      // Convert uploaded file to PDF
      const pdfPath = generatePdfPath(req.file.path);
      let finalPdfPath: string | null = null;
      
      try {
        finalPdfPath = await convertDocxToPdf(req.file.path, pdfPath);
        console.log(`✅ Document converted to PDF: ${finalPdfPath}`);
      } catch (error: any) {
        console.error("⚠️  PDF conversion failed:", error.message);
        // Continue without PDF - user will see "PDF not available"
      }

      // Create initial version
      await storage.createDocumentVersion({
        documentId: document.id,
        versionNumber: 1,
        filePath: req.file.path,
        fileName: req.file.originalname,
        fileType: req.file.mimetype,
        pdfPath: finalPdfPath,
      });

      // Create activity log
      await storage.createActivityLog({
        documentId: document.id,
        userId,
        action: "created",
        newStatus: "pending",
      });

      // Notify all approvers of new document pending review
      const approvers = await storage.getUsersByRole("approver");
      for (const approver of approvers) {
        await storage.createNotification({
          userId: approver.id,
          documentId: document.id,
          message: `New document "${docName}" submitted by ${preparerName} requires your review`,
        });
      }

      res.json(document);
    } catch (error: any) {
      console.error("Error creating document:", error);
      res.status(500).json({ message: error.message || "Failed to create document" });
    }
  });

  app.get("/api/documents/my", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const documents = await storage.getDocumentsByCreator(userId);
      res.json(documents);
    } catch (error) {
      console.error("Error fetching documents:", error);
      res.status(500).json({ message: "Failed to fetch documents" });
    }
  });

  app.get("/api/documents/pending-review", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const user = await storage.getUser(userId);

      if (!user || (user.role !== "approver" && user.role !== "issuer")) {
        return res.status(403).json({ message: "Access denied" });
      }

      const documents = await storage.getAllDocuments();
      res.json(documents);
    } catch (error) {
      console.error("Error fetching documents:", error);
      res.status(500).json({ message: "Failed to fetch documents" });
    }
  });

  app.get("/api/documents/all", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const user = await storage.getUser(userId);

      if (!user || user.role !== "issuer") {
        return res.status(403).json({ message: "Only issuers can view all documents" });
      }

      const documents = await storage.getAllDocuments();
      res.json(documents);
    } catch (error) {
      console.error("Error fetching documents:", error);
      res.status(500).json({ message: "Failed to fetch documents" });
    }
  });

  app.post("/api/documents/:id/approve", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const user = await storage.getUser(userId);

      if (!user || user.role !== "approver") {
        return res.status(403).json({ message: "Only approvers can approve documents" });
      }

      const { id } = req.params;
      const { action, remarks, shareWithDepartments } = req.body;

      const document = await storage.getDocument(id);
      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }

      const newStatus = action === "approve" ? "approved" : "declined";
      const updatedDocument = await storage.updateDocumentStatus(
        id, 
        newStatus,
        shareWithDepartments
      );

      // Create activity log
      await storage.createActivityLog({
        documentId: id,
        userId,
        action,
        remarks: remarks || null,
        previousStatus: document.status,
        newStatus,
      });

      // Create notification for creator
      await storage.createNotification({
        userId: document.creatorId,
        documentId: id,
        message: `Your document "${document.docName}" has been ${newStatus}${remarks ? `: ${remarks}` : ''}`,
      });

      // If approved, notify all issuers
      if (action === "approve") {
        const issuers = await storage.getUsersByRole("issuer");
        for (const issuer of issuers) {
          await storage.createNotification({
            userId: issuer.id,
            documentId: id,
            message: `Document "${document.docName}" has been approved and is ready for issuance`,
          });
        }
      }

      res.json(updatedDocument);
    } catch (error: any) {
      console.error("Error approving document:", error);
      res.status(500).json({ message: error.message || "Failed to approve document" });
    }
  });

  app.post("/api/documents/:id/issue", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const user = await storage.getUser(userId);

      if (!user || user.role !== "issuer") {
        return res.status(403).json({ message: "Only issuers can issue documents" });
      }

      const { id } = req.params;
      const { action, remarks, headerInfo, footerInfo } = req.body;

      const document = await storage.getDocument(id);
      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }

      const newStatus = action === "issue" ? "issued" : "declined";
      const updatedDocument = await storage.updateDocumentStatus(id, newStatus);

      // If issuing, update the latest version with control copy info and metadata
      if (action === "issue") {
        const latestVersion = await storage.getLatestDocumentVersion(id);
        if (latestVersion) {
          const controlCopyNumber = `CC-${document.docNumber}-${Date.now()}`;
          
          // Update version with control copy, header/footer info
          await storage.updateDocumentVersion(latestVersion.id, {
            controlCopyNumber,
            issuedById: userId,
            printedDate: new Date(),
            headerInfo: headerInfo || `Document: ${document.docName} | Doc No: ${document.docNumber}`,
            footerInfo: footerInfo || `Issued by: ${user.firstName} ${user.lastName} | Control Copy: ${controlCopyNumber}`,
          });
        }
      }

      // Create activity log
      await storage.createActivityLog({
        documentId: id,
        userId,
        action,
        remarks: remarks || null,
        previousStatus: document.status,
        newStatus,
      });

      // Create notification for creator
      await storage.createNotification({
        userId: document.creatorId,
        documentId: id,
        message: `Your document "${document.docName}" has been ${newStatus}${remarks ? `: ${remarks}` : ''}`,
      });

      res.json(updatedDocument);
    } catch (error: any) {
      console.error("Error issuing document:", error);
      res.status(500).json({ message: error.message || "Failed to issue document" });
    }
  });

  // Document version routes
  app.get("/api/documents/:id/versions", isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const versions = await storage.getDocumentVersions(id);
      res.json(versions);
    } catch (error) {
      console.error("Error fetching document versions:", error);
      res.status(500).json({ message: "Failed to fetch document versions" });
    }
  });

  // PDF viewing route
  app.get("/api/documents/:id/pdf", isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const document = await storage.getDocument(id);
      
      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }

      const latestVersion = await storage.getLatestDocumentVersion(id);
      if (!latestVersion) {
        return res.status(404).json({ message: "No versions found for this document" });
      }

      if (!latestVersion.pdfPath) {
        console.log(`⚠️  PDF not available for document ${id} - conversion may have failed`);
        return res.status(404).json({ 
          message: "PDF not available. The document may not have been converted to PDF format yet, or conversion failed. Please contact support if this persists." 
        });
      }

      const pdfPath = latestVersion.pdfPath;
      if (!fs.existsSync(pdfPath)) {
        console.error(`❌ PDF file missing from filesystem: ${pdfPath}`);
        return res.status(404).json({ 
          message: "PDF file not found on server. The file may have been moved or deleted." 
        });
      }

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename="${latestVersion.fileName.replace(/\.[^/.]+$/, '')}.pdf"`);
      
      const fileStream = fs.createReadStream(pdfPath);
      fileStream.on('error', (err) => {
        console.error("Error reading PDF file:", err);
        if (!res.headersSent) {
          res.status(500).json({ message: "Error reading PDF file" });
        }
      });
      fileStream.pipe(res);
    } catch (error) {
      console.error("Error serving PDF:", error);
      if (!res.headersSent) {
        res.status(500).json({ message: "Failed to serve PDF" });
      }
    }
  });

  // Notification routes
  app.get("/api/notifications", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const notifications = await storage.getUserNotifications(userId);
      res.json(notifications);
    } catch (error) {
      console.error("Error fetching notifications:", error);
      res.status(500).json({ message: "Failed to fetch notifications" });
    }
  });

  app.patch("/api/notifications/:id/read", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const { id } = req.params;
      
      // Verify the notification belongs to the user
      const notifications = await storage.getUserNotifications(userId);
      const notification = notifications.find(n => n.id === id);
      
      if (!notification) {
        return res.status(404).json({ message: "Notification not found or access denied" });
      }
      
      await storage.markNotificationAsRead(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error marking notification as read:", error);
      res.status(500).json({ message: "Failed to mark notification as read" });
    }
  });

  // Reminder system - Check for upcoming due dates
  app.get("/api/check-reminders", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const user = await storage.getUser(userId);

      if (!user || user.role !== "issuer") {
        return res.status(403).json({ message: "Only issuers can check reminders" });
      }

      const allDocuments = await storage.getAllDocuments();
      const today = new Date();
      const reminderThresholdDays = 30; // Notify 30 days before due date
      let remindersCreated = 0;

      for (const document of allDocuments) {
        if (document.duePeriod && document.status === "issued") {
          // Parse due period (assuming format like "30 days", "60 days", etc.)
          const daysMatch = document.duePeriod.match(/(\d+)\s*days?/i);
          if (daysMatch && document.dateOfIssue) {
            const dueDays = parseInt(daysMatch[1]);
            const issueDate = new Date(document.dateOfIssue);
            const dueDate = new Date(issueDate);
            dueDate.setDate(dueDate.getDate() + dueDays);
            
            const daysUntilDue = Math.floor((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
            
            // Create reminder if within threshold
            if (daysUntilDue > 0 && daysUntilDue <= reminderThresholdDays) {
              // Notify creator to prepare revision
              await storage.createNotification({
                userId: document.creatorId,
                documentId: document.id,
                message: `Reminder: Document "${document.docName}" is due for revision in ${daysUntilDue} days`,
              });
              
              // Notify all issuers
              const issuers = await storage.getUsersByRole("issuer");
              for (const issuer of issuers) {
                await storage.createNotification({
                  userId: issuer.id,
                  documentId: document.id,
                  message: `Reminder: Document "${document.docName}" will need revision in ${daysUntilDue} days`,
                });
              }
              remindersCreated++;
            }
          }
        }
      }

      res.json({ message: `Created ${remindersCreated} reminders`, count: remindersCreated });
    } catch (error) {
      console.error("Error checking reminders:", error);
      res.status(500).json({ message: "Failed to check reminders" });
    }
  });

  // Activity log routes
  app.get("/api/activity-logs", isAuthenticated, async (_req: any, res) => {
    try {
      const logs = await storage.getActivityLogs();
      
      // Enrich logs with user and document details
      const enrichedLogs = await Promise.all(
        logs.map(async (log) => {
          const user = await storage.getUser(log.userId);
          const document = await storage.getDocument(log.documentId);
          return {
            ...log,
            user: user ? {
              email: user.email,
              firstName: user.firstName,
              lastName: user.lastName,
            } : null,
            document: document ? {
              docName: document.docName,
              docNumber: document.docNumber,
            } : null,
          };
        })
      );
      
      res.json(enrichedLogs);
    } catch (error) {
      console.error("Error fetching activity logs:", error);
      res.status(500).json({ message: "Failed to fetch activity logs" });
    }
  });

  app.get("/api/activity-logs/export", isAuthenticated, async (_req: any, res) => {
    try {
      const logs = await storage.getActivityLogs();
      console.log(`📊 Export: Found ${logs.length} activity logs`);
      
      // Enrich logs with user and document details
      const enrichedLogs = await Promise.all(
        logs.map(async (log) => {
          const user = await storage.getUser(log.userId);
          const document = await storage.getDocument(log.documentId);
          return {
            ...log,
            user,
            document,
          };
        })
      );
      
      console.log(`📊 Export: Enriched ${enrichedLogs.length} logs`);
      
      // Helper function to escape CSV values
      const escapeCSV = (value: string | null | undefined): string => {
        if (!value) return '';
        // Escape double quotes by doubling them and wrap in quotes if contains comma, newline, or quote
        const needsQuotes = value.includes(',') || value.includes('\n') || value.includes('"');
        const escaped = value.replace(/"/g, '""');
        return needsQuotes ? `"${escaped}"` : escaped;
      };
      
      // Helper function to format date
      const formatDate = (date: Date | null | undefined): string => {
        if (!date) return '';
        return new Date(date).toLocaleString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        });
      };
      
      // Create CSV with proper Excel formatting
      const headers = ['Timestamp', 'Document Name', 'Doc Number', 'User Email', 'User Name', 'Action', 'Status Change', 'Remarks'];
      const csvRows = [
        headers.join(','),
        ...enrichedLogs.map((log) => {
          const row = [
            escapeCSV(formatDate(log.createdAt)),
            escapeCSV(log.document?.docName || 'N/A'),
            escapeCSV(log.document?.docNumber || 'N/A'),
            escapeCSV(log.user?.email || 'N/A'),
            escapeCSV(log.user?.firstName && log.user?.lastName ? `${log.user.firstName} ${log.user.lastName}` : 'N/A'),
            escapeCSV(log.action || ''),
            escapeCSV(log.previousStatus && log.newStatus ? `${log.previousStatus} → ${log.newStatus}` : ''),
            escapeCSV(log.remarks || '')
          ];
          return row.join(',');
        })
      ];
      
      const csv = csvRows.join('\r\n'); // Use Windows-style line endings for better Excel compatibility

      console.log(`📊 Export: CSV has ${csvRows.length} rows (including header)`);
      console.log(`📊 Export: First 200 chars: ${csv.substring(0, 200)}`);

      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", "attachment; filename=activity-log.csv");
      // Add BOM for proper Excel UTF-8 handling
      res.send('\uFEFF' + csv);
    } catch (error) {
      console.error("Error exporting activity logs:", error);
      res.status(500).json({ message: "Failed to export activity logs" });
    }
  });

  app.post("/api/regenerate-pdfs", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const user = await storage.getUser(userId);

      if (!user || user.role !== "issuer") {
        return res.status(403).json({ message: "Only issuers can regenerate PDFs" });
      }

      console.log("🔄 Starting PDF regeneration for all documents...");
      const allDocuments = await storage.getAllDocuments();
      let successCount = 0;
      let failCount = 0;
      const results = [];

      for (const document of allDocuments) {
        const latestVersion = await storage.getLatestDocumentVersion(document.id);
        
        if (!latestVersion) {
          results.push({
            documentId: document.id,
            docName: document.docName,
            status: "skipped",
            reason: "No version found"
          });
          continue;
        }

        if (latestVersion.pdfPath && fs.existsSync(latestVersion.pdfPath)) {
          results.push({
            documentId: document.id,
            docName: document.docName,
            status: "skipped",
            reason: "PDF already exists"
          });
          continue;
        }

        if (!latestVersion.filePath || !fs.existsSync(latestVersion.filePath)) {
          results.push({
            documentId: document.id,
            docName: document.docName,
            status: "failed",
            reason: "Original file not found"
          });
          failCount++;
          continue;
        }

        try {
          const pdfPath = generatePdfPath(latestVersion.filePath);
          await convertDocxToPdf(latestVersion.filePath, pdfPath);
          
          await storage.updateDocumentVersion(latestVersion.id, {
            pdfPath: pdfPath
          });

          results.push({
            documentId: document.id,
            docName: document.docName,
            status: "success",
            reason: "PDF generated successfully"
          });
          successCount++;
        } catch (error: any) {
          console.error(`❌ Failed to convert ${document.docName}:`, error.message);
          results.push({
            documentId: document.id,
            docName: document.docName,
            status: "failed",
            reason: error.message
          });
          failCount++;
        }
      }

      console.log(`✅ PDF regeneration complete: ${successCount} successful, ${failCount} failed`);
      res.json({
        success: true,
        totalDocuments: allDocuments.length,
        successCount,
        failCount,
        results
      });
    } catch (error: any) {
      console.error("Error regenerating PDFs:", error);
      res.status(500).json({ message: error.message || "Failed to regenerate PDFs" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
