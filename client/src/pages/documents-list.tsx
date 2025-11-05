import { useQuery } from "@tanstack/react-query";
import type { Document } from "@shared/schema";
import { useAuth } from "@/hooks/useAuth";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Link } from "wouter";
import { FileText, Search, Eye } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { useState } from "react";

export default function DocumentsList() {
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");

  const endpoint = user?.role === "issuer" 
    ? "/api/documents/all" 
    : user?.role === "approver"
    ? "/api/documents/pending-review"
    : "/api/documents/my";

  const { data: documents = [], isLoading } = useQuery<Document[]>({
    queryKey: [endpoint],
  });

  const getStatusBadge = (status: string) => {
    const variants: Record<string, { variant: "default" | "secondary" | "destructive" | "outline", label: string }> = {
      pending: { variant: "secondary", label: "Pending" },
      approved: { variant: "default", label: "Approved" },
      declined: { variant: "destructive", label: "Declined" },
      issued: { variant: "default", label: "Issued" },
    };
    const config = variants[status] || { variant: "secondary" as const, label: status };
    return <Badge variant={config.variant}>{config.label}</Badge>;
  };

  const filteredDocuments = documents.filter((doc) =>
    doc.docName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    doc.docNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
    doc.preparerName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold bg-gradient-to-r from-primary via-purple-600 to-secondary bg-clip-text text-transparent">
            Documents
          </h1>
          <p className="text-muted-foreground mt-2 text-sm md:text-base">
            {user?.role === "issuer" 
              ? "View all documents in the system" 
              : user?.role === "approver"
              ? "Review documents pending approval"
              : "Manage your submitted documents"}
          </p>
        </div>
        {user?.role === "creator" && (
          <Link href="/documents/new">
            <Button 
              className="bg-gradient-to-r from-primary to-secondary hover:opacity-90 transition-opacity shadow-lg w-full sm:w-auto"
              data-testid="button-new-document-list"
            >
              <FileText className="w-4 h-4 mr-2" />
              New Document
            </Button>
          </Link>
        )}
      </div>

      <Card className="p-6 shadow-lg border-primary/10 bg-gradient-to-br from-card via-card to-card/95">
        <div className="mb-6">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search documents..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
              data-testid="input-search-documents"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="text-center py-12 text-muted-foreground">
            Loading documents...
          </div>
        ) : filteredDocuments.length === 0 ? (
          <div className="text-center py-12">
            <FileText className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground mb-4">
              {searchQuery ? "No documents match your search" : "No documents found"}
            </p>
            {user?.role === "creator" && !searchQuery && (
              <Link href="/documents/new">
                <Button>Create Your First Document</Button>
              </Link>
            )}
          </div>
        ) : (
          <div className="border border-card-border rounded-lg overflow-hidden overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Document Name</TableHead>
                  <TableHead>Doc Number</TableHead>
                  <TableHead>Preparer</TableHead>
                  <TableHead>Revision</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredDocuments.map((doc) => (
                  <TableRow key={doc.id} data-testid={`row-doc-${doc.id}`}>
                    <TableCell className="font-medium">{doc.docName}</TableCell>
                    <TableCell>{doc.docNumber}</TableCell>
                    <TableCell>{doc.preparerName}</TableCell>
                    <TableCell>v{doc.revisionNumber}</TableCell>
                    <TableCell>{getStatusBadge(doc.status)}</TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {doc.createdAt && formatDistanceToNow(new Date(doc.createdAt), { addSuffix: true })}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => window.open(`/api/documents/${doc.id}/pdf`, '_blank')}
                        data-testid={`button-view-${doc.id}`}
                      >
                        <Eye className="w-4 h-4 mr-1" />
                        View PDF
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>
    </div>
  );
}
