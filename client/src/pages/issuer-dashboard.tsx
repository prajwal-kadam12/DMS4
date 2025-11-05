import { useQuery, useMutation } from "@tanstack/react-query";
import type { Document } from "@shared/schema";
import { StatCard } from "@/components/stat-card";
import { FileInput, CheckCircle, FileText, Clock, Eye, RefreshCw } from "lucide-react";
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
import { formatDistanceToNow } from "date-fns";
import { useState } from "react";
import { ReviewModal } from "@/components/review-modal";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

export default function IssuerDashboard() {
  const { data: documents = [], isLoading } = useQuery<Document[]>({
    queryKey: ["/api/documents/all"],
  });

  const [selectedDocument, setSelectedDocument] = useState<Document | null>(null);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const { toast } = useToast();

  const regeneratePdfsMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/regenerate-pdfs");
      return await res.json();
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/documents/all"] });
      toast({
        title: "PDF Regeneration Complete",
        description: `Successfully converted ${data.successCount} documents. ${data.failCount} failed.`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to regenerate PDFs",
        variant: "destructive",
      });
    },
  });

  const stats = {
    pendingIssuance: documents.filter((d) => d.status === "approved").length,
    issued: documents.filter((d) => d.status === "issued").length,
    total: documents.length,
    pending: documents.filter((d) => d.status === "pending").length,
  };

  const handleIssue = (document: Document) => {
    setSelectedDocument(document);
    setIsReviewModalOpen(true);
  };

  const approvedDocuments = documents.filter((d) => d.status === "approved");

  return (
    <div className="space-y-6 md:space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold bg-gradient-to-r from-accent to-primary bg-clip-text text-transparent">Issuer Dashboard</h1>
          <p className="text-muted-foreground mt-2 flex items-center gap-2 text-sm md:text-base">
            <FileInput className="w-4 h-4" />
            Finalize and issue approved documents
          </p>
        </div>
        <Button
          onClick={() => regeneratePdfsMutation.mutate()}
          disabled={regeneratePdfsMutation.isPending}
          variant="outline"
          className="w-full sm:w-auto"
          data-testid="button-regenerate-pdfs"
        >
          <RefreshCw className={`w-4 h-4 mr-2 ${regeneratePdfsMutation.isPending ? 'animate-spin' : ''}`} />
          {regeneratePdfsMutation.isPending ? 'Regenerating...' : 'Regenerate PDFs'}
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Pending Issuance"
          value={stats.pendingIssuance}
          icon={Clock}
          description="Ready to be issued"
          colorScheme="accent"
        />
        <StatCard
          title="Issued"
          value={stats.issued}
          icon={CheckCircle}
          description="Successfully issued"
          colorScheme="success"
        />
        <StatCard
          title="Total Documents"
          value={stats.total}
          icon={FileText}
          description="All documents in system"
          colorScheme="primary"
          breakdown={[
            { label: "Issued", value: stats.issued, color: "bg-green-500" },
            { label: "Approved", value: stats.pendingIssuance, color: "bg-blue-500" },
            { label: "In Review", value: stats.pending, color: "bg-yellow-500" }
          ]}
        />
        <StatCard
          title="In Review"
          value={stats.pending}
          icon={FileInput}
          description="Awaiting approval"
          colorScheme="secondary"
        />
      </div>

      <Card className="p-6">
        <h2 className="text-xl font-semibold text-card-foreground mb-6">Approved Documents - Ready for Issuance</h2>
        
        {isLoading ? (
          <div className="text-center py-12 text-muted-foreground">
            Loading documents...
          </div>
        ) : approvedDocuments.length === 0 ? (
          <div className="text-center py-12">
            <FileInput className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">No approved documents ready for issuance</p>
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
                  <TableHead>Approved</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {approvedDocuments.map((doc) => (
                  <TableRow key={doc.id} data-testid={`row-approved-${doc.id}`}>
                    <TableCell className="font-medium">{doc.docName}</TableCell>
                    <TableCell>{doc.docNumber}</TableCell>
                    <TableCell>{doc.preparerName}</TableCell>
                    <TableCell>v{doc.revisionNumber}</TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {doc.updatedAt && formatDistanceToNow(new Date(doc.updatedAt), { addSuffix: true })}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => window.open(`/api/documents/${doc.id}/pdf`, '_blank')}
                          data-testid={`button-view-${doc.id}`}
                        >
                          <Eye className="w-4 h-4 mr-1" />
                          View PDF
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => handleIssue(doc)}
                          data-testid={`button-issue-${doc.id}`}
                        >
                          Issue Document
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>

      {selectedDocument && (
        <ReviewModal
          document={selectedDocument}
          isOpen={isReviewModalOpen}
          onClose={() => {
            setIsReviewModalOpen(false);
            setSelectedDocument(null);
          }}
          role="issuer"
        />
      )}
    </div>
  );
}
