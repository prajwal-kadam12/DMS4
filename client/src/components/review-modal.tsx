import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Document } from "@shared/schema";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { isUnauthorizedError } from "@/lib/authUtils";
import { Eye } from "lucide-react";

interface ReviewModalProps {
  document: Document;
  isOpen: boolean;
  onClose: () => void;
  role: "approver" | "issuer";
}

export function ReviewModal({ document, isOpen, onClose, role }: ReviewModalProps) {
  const { toast } = useToast();
  const [remarks, setRemarks] = useState("");
  const [shareWithDepartments, setShareWithDepartments] = useState(false);

  const reviewMutation = useMutation({
    mutationFn: async (action: "approve" | "decline" | "issue") => {
      const endpoint = role === "approver" 
        ? `/api/documents/${document.id}/approve`
        : `/api/documents/${document.id}/issue`;
      
      await apiRequest("POST", endpoint, {
        action,
        remarks,
        shareWithDepartments: role === "approver" ? shareWithDepartments : undefined,
      });
    },
    onSuccess: (_, action) => {
      const actionText = action === "approve" ? "approved" : action === "decline" ? "declined" : "issued";
      toast({
        title: "Success",
        description: `Document ${actionText} successfully`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
      queryClient.invalidateQueries({ queryKey: ["/api/notifications"] });
      onClose();
    },
    onError: (error: Error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleApprove = () => {
    reviewMutation.mutate("approve");
  };

  const handleDecline = () => {
    if (!remarks.trim()) {
      toast({
        title: "Remarks Required",
        description: "Please provide remarks when declining a document",
        variant: "destructive",
      });
      return;
    }
    reviewMutation.mutate("decline");
  };

  const handleIssue = () => {
    reviewMutation.mutate("issue");
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-lg md:text-xl">
            {role === "approver" ? "Review Document" : "Issue Document"}
          </DialogTitle>
          <DialogDescription className="text-sm">
            {role === "approver" 
              ? "Review the document details and approve or decline the submission." 
              : "Review the document details and issue or decline the document."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label className="text-xs text-muted-foreground">Document Name</Label>
              <p className="text-sm font-medium mt-1">{document.docName}</p>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Document Number</Label>
              <p className="text-sm font-medium mt-1">{document.docNumber}</p>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Preparer</Label>
              <p className="text-sm font-medium mt-1">{document.preparerName}</p>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Revision</Label>
              <p className="text-sm font-medium mt-1">v{document.revisionNumber}</p>
            </div>
          </div>

          {document.reasonForRevision && (
            <div>
              <Label className="text-xs text-muted-foreground">Reason for Revision</Label>
              <p className="text-sm mt-1">{document.reasonForRevision}</p>
            </div>
          )}

          <div className="flex justify-end">
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.open(`/api/documents/${document.id}/pdf`, '_blank')}
              data-testid="button-view-document-modal"
            >
              <Eye className="w-4 h-4 mr-2" />
              View Document
            </Button>
          </div>

          <div className="space-y-2">
            <Label htmlFor="remarks">
              Remarks {role === "approver" && "(Required for declining)"}
            </Label>
            <Textarea
              id="remarks"
              placeholder="Add your remarks here..."
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className="min-h-24"
              data-testid="textarea-remarks"
            />
          </div>

          {role === "approver" && (
            <div className="flex items-center gap-2">
              <Checkbox
                id="share"
                checked={shareWithDepartments}
                onCheckedChange={(checked) => setShareWithDepartments(checked === true)}
                data-testid="checkbox-share-departments"
              />
              <Label htmlFor="share" className="text-sm cursor-pointer">
                Share with departments
              </Label>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 flex-col sm:flex-row">
          {role === "approver" ? (
            <>
              <Button
                variant="outline"
                onClick={onClose}
                disabled={reviewMutation.isPending}
                className="w-full sm:w-auto"
                data-testid="button-modal-cancel"
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={handleDecline}
                disabled={reviewMutation.isPending}
                className="w-full sm:w-auto"
                data-testid="button-decline"
              >
                Decline
              </Button>
              <Button
                onClick={handleApprove}
                disabled={reviewMutation.isPending}
                className="w-full sm:w-auto"
                data-testid="button-approve"
              >
                {reviewMutation.isPending ? "Processing..." : "Approve"}
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="outline"
                onClick={onClose}
                disabled={reviewMutation.isPending}
                className="w-full sm:w-auto"
                data-testid="button-modal-cancel"
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={handleDecline}
                disabled={reviewMutation.isPending}
                className="w-full sm:w-auto"
                data-testid="button-decline-issuer"
              >
                Decline
              </Button>
              <Button
                onClick={handleIssue}
                disabled={reviewMutation.isPending}
                className="w-full sm:w-auto"
                data-testid="button-issue-confirm"
              >
                {reviewMutation.isPending ? "Issuing..." : "Issue Document"}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
