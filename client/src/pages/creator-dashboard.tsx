import { useQuery } from "@tanstack/react-query";
import type { Document } from "@shared/schema";
import { StatCard } from "@/components/stat-card";
import { FileText, CheckCircle, XCircle, Clock, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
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
import { formatDistanceToNow } from "date-fns";

export default function CreatorDashboard() {
  const { data: documents = [], isLoading } = useQuery<Document[]>({
    queryKey: ["/api/documents/my"],
  });

  const stats = {
    total: documents.length,
    approved: documents.filter((d) => d.status === "approved" || d.status === "issued").length,
    declined: documents.filter((d) => d.status === "declined").length,
    pending: documents.filter((d) => d.status === "pending").length,
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, { variant: "default" | "secondary" | "destructive" | "outline", label: string }> = {
      pending: { variant: "secondary", label: "Pending" },
      approved: { variant: "default", label: "Approved" },
      declined: { variant: "destructive", label: "Declined" },
      issued: { variant: "default", label: "Issued" },
    };
    const config = variants[status] || { variant: "secondary" as const, label: status };
    return <Badge variant={config.variant} data-testid={`badge-status-${status}`}>{config.label}</Badge>;
  };

  const recentDocuments = documents.slice(0, 5);

  return (
    <div className="space-y-6 md:space-y-8">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">Creator Dashboard</h1>
          <p className="text-muted-foreground mt-2 flex items-center gap-2 text-sm md:text-base">
            <FileText className="w-4 h-4" />
            Manage and track your documents
          </p>
        </div>
        <Link href="/documents/new">
          <Button size="default" className="bg-gradient-to-r from-primary to-secondary hover:from-primary/90 hover:to-secondary/90 text-white shadow-lg shadow-primary/30 w-full sm:w-auto" data-testid="button-new-document">
            <FileText className="w-4 h-4 mr-2" />
            New Document
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Total Documents"
          value={stats.total}
          icon={FileText}
          description="All documents created"
          colorScheme="primary"
          breakdown={[
            { label: "Approved", value: stats.approved, color: "bg-green-500" },
            { label: "Pending", value: stats.pending, color: "bg-yellow-500" },
            { label: "Declined", value: stats.declined, color: "bg-red-500" }
          ]}
        />
        <StatCard
          title="Approved"
          value={stats.approved}
          icon={CheckCircle}
          description="Successfully approved"
          colorScheme="success"
        />
        <StatCard
          title="Declined"
          value={stats.declined}
          icon={XCircle}
          description="Requires revision"
          colorScheme="accent"
        />
        <StatCard
          title="Pending Review"
          value={stats.pending}
          icon={Clock}
          description="Awaiting approval"
          colorScheme="secondary"
        />
      </div>

      <Card className="p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-semibold text-card-foreground">Recent Documents</h2>
          <Link href="/documents">
            <Button variant="outline" size="sm" data-testid="button-view-all">
              View All
            </Button>
          </Link>
        </div>
        
        {isLoading ? (
          <div className="text-center py-12 text-muted-foreground">
            Loading documents...
          </div>
        ) : recentDocuments.length === 0 ? (
          <div className="text-center py-12">
            <FileText className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground mb-4">No documents yet</p>
            <Link href="/documents/new">
              <Button data-testid="button-create-first">Create Your First Document</Button>
            </Link>
          </div>
        ) : (
          <div className="border border-card-border rounded-lg overflow-hidden overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Document Name</TableHead>
                  <TableHead>Doc Number</TableHead>
                  <TableHead>Revision</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentDocuments.map((doc) => (
                  <TableRow key={doc.id} data-testid={`row-document-${doc.id}`}>
                    <TableCell className="font-medium">{doc.docName}</TableCell>
                    <TableCell>{doc.docNumber}</TableCell>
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
