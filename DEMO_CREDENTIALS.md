# Demo User Credentials

This document contains the login credentials for the Document Management System demo users.

## Available User Accounts

### Creator Account
- **Email:** creator@gmail.com
- **Password:** creator123
- **Role:** Creator
- **Permissions:** Can create and upload documents

### Approver Account
- **Email:** approver@gmail.com
- **Password:** approver123
- **Role:** Approver
- **Permissions:** Can approve or decline documents

### Issuer Account
- **Email:** issuer@gmail.com
- **Password:** issuer123
- **Role:** Issuer
- **Permissions:** Can issue approved documents and convert to PDF

## Important Notes

1. **Data Persistence:** User credentials are stored in `server/users-backup.json` with bcrypt-hashed passwords
2. **Automatic Initialization:** Users are automatically created on server startup if they don't exist
3. **Password Security:** Both the backup file and database store passwords hashed with bcrypt for security. Plaintext passwords are only shown in this documentation file for demo purposes
4. **Troubleshooting:** If you cannot log in:
   - Restart the application to trigger user initialization
   - Check the server logs for "👥 User initialization complete"
   - Run the seed script manually: `npx tsx server/seed.ts`

## User Data Backup

All user data is automatically backed up in JSON format at:
- `server/users-backup.json`

This ensures that user credentials are never lost and can be easily restored if needed.

---

Last Updated: November 5, 2025
