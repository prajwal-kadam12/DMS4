import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertDocumentSchema } from "@shared/schema";
import { z } from "zod";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Upload, ArrowLeft } from "lucide-react";
import { useState } from "react";

const documentFormSchema = insertDocumentSchema.extend({
  file: z.instanceof(File, { message: "Please upload a document file" }),
});

type DocumentFormValues = z.infer<typeof documentFormSchema>;

export default function DocumentForm() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const form = useForm<DocumentFormValues>({
    resolver: zodResolver(documentFormSchema),
    defaultValues: {
      docName: "",
      docNumber: "",
      revisionNumber: 0,
      duePeriod: "",
      preparerName: user?.firstName && user?.lastName ? `${user.firstName} ${user.lastName}` : "",
      reasonForRevision: "",
      creatorId: user?.id || "",
    },
  });

  const createDocumentMutation = useMutation({
    mutationFn: async (data: DocumentFormValues) => {
      const formData = new FormData();
      formData.append("file", data.file);
      formData.append("docName", data.docName);
      formData.append("docNumber", data.docNumber);
      formData.append("revisionNumber", data.revisionNumber.toString());
      formData.append("duePeriod", data.duePeriod || "");
      formData.append("preparerName", data.preparerName);
      formData.append("reasonForRevision", data.reasonForRevision || "");
      formData.append("creatorId", data.creatorId);

      const response = await fetch("/api/documents", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to create document");
      }

      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Document created successfully and submitted for approval",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
      setLocation("/documents");
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: DocumentFormValues) => {
    createDocumentMutation.mutate(data);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      form.setValue("file", file);
      form.clearErrors("file");
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-3 md:gap-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setLocation("/documents")}
          className="hover:bg-primary/10 flex-shrink-0"
          data-testid="button-back"
        >
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div>
          <h1 className="text-2xl md:text-4xl font-bold bg-gradient-to-r from-primary via-purple-600 to-secondary bg-clip-text text-transparent">
            Create New Document
          </h1>
          <p className="text-muted-foreground mt-2 text-sm md:text-base">Fill in the document details and upload your file</p>
        </div>
      </div>

      <Card className="p-4 md:p-6 lg:p-8 shadow-lg border-primary/10 bg-gradient-to-br from-card via-card to-card/95">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div className="space-y-4">
              <h3 className="text-lg font-semibold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
                Document Information
              </h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="docName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Document Name *</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="e.g., Quality Control SOP" 
                          {...field} 
                          data-testid="input-doc-name"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="docNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Document Number *</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="e.g., SOP-QC-001" 
                          {...field} 
                          data-testid="input-doc-number"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="revisionNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Revision Number</FormLabel>
                      <FormControl>
                        <Input 
                          type="number" 
                          {...field}
                          onChange={(e) => {
                            const value = e.target.value;
                            field.onChange(value === "" ? "" : parseInt(value));
                          }}
                          data-testid="input-revision-number"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="duePeriod"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Due Period</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="e.g., 6 months, 1 year" 
                          {...field}
                          value={field.value || ""}
                          data-testid="input-due-period"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="preparerName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Preparer Name *</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="Your full name" 
                        {...field} 
                        data-testid="input-preparer-name"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="reasonForRevision"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Reason for Revision</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Describe the reason for this revision..." 
                        className="min-h-24"
                        {...field}
                        value={field.value || ""}
                        data-testid="input-reason"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="space-y-4">
              <h3 className="text-lg font-semibold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
                File Upload
              </h3>
              
              <FormField
                control={form.control}
                name="file"
                render={() => (
                  <FormItem>
                    <FormLabel>Document File (Word/PDF) *</FormLabel>
                    <FormControl>
                      <div className="relative border-2 border-dashed border-primary/30 rounded-xl p-12 text-center hover:border-primary/50 hover:bg-primary/5 transition-all cursor-pointer">
                        <Upload className="w-12 h-12 text-primary mx-auto mb-4" />
                        <div className="space-y-2">
                          <p className="text-sm font-medium text-foreground">
                            {selectedFile ? selectedFile.name : "Click to upload or drag and drop"}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Word documents (.docx) or PDF files
                          </p>
                        </div>
                        <input
                          type="file"
                          accept=".docx,.pdf,.doc"
                          onChange={handleFileChange}
                          className="absolute inset-0 opacity-0 cursor-pointer"
                          data-testid="input-file"
                        />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-6">
              <Button
                type="submit"
                size="default"
                className="bg-gradient-to-r from-primary to-secondary hover:opacity-90 transition-opacity shadow-lg w-full sm:w-auto"
                disabled={createDocumentMutation.isPending}
                data-testid="button-submit"
              >
                {createDocumentMutation.isPending ? "Creating..." : "Create Document"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setLocation("/documents")}
                className="w-full sm:w-auto"
                data-testid="button-cancel"
              >
                Cancel
              </Button>
            </div>
          </form>
        </Form>
      </Card>
    </div>
  );
}
