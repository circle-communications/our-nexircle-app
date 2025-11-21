import { useQuery, useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { 
  Plus, 
  CheckCircle2, 
  Trash2, 
  Eye,
  Mail,
  Building2,
  User,
  Phone
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";

interface Enquiry {
  id: string;
  companyName: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string | null;
  message: string | null;
  status: "new" | "contacted" | "qualified" | "converted" | "rejected";
  source: string | null;
  interestedPlan: string | null;
  expectedUsers: number | null;
  createdAt: string;
  convertedToTenantId: string | null;
}

const enquirySchema = z.object({
  companyName: z.string().min(1, "Company name is required"),
  contactName: z.string().min(1, "Contact name is required"),
  contactEmail: z.string().email("Invalid email address"),
  contactPhone: z.string().optional(),
  message: z.string().optional(),
  status: z.enum(["new", "contacted", "qualified", "converted", "rejected"]),
  source: z.string().optional(),
  interestedPlan: z.string().optional(),
  expectedUsers: z.coerce.number().optional(),
});

type EnquiryFormData = z.infer<typeof enquirySchema>;

export default function EnquiriesManagement() {
  const { toast } = useToast();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [selectedEnquiry, setSelectedEnquiry] = useState<Enquiry | null>(null);
  const [convertingEnquiry, setConvertingEnquiry] = useState<Enquiry | null>(null);

  const form = useForm<EnquiryFormData>({
    resolver: zodResolver(enquirySchema),
    defaultValues: {
      companyName: "",
      contactName: "",
      contactEmail: "",
      contactPhone: "",
      message: "",
      status: "new",
      source: "",
      interestedPlan: "starter",
      expectedUsers: 1,
    },
  });

  const { data: enquiries = [], isLoading } = useQuery<Enquiry[]>({
    queryKey: ["/api/superadmin/enquiries"],
  });

  const createMutation = useMutation({
    mutationFn: async (data: EnquiryFormData) => {
      return apiRequest("/api/superadmin/enquiries", {
        method: "POST",
        body: JSON.stringify(data),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/superadmin/enquiries"] });
      setIsCreateDialogOpen(false);
      form.reset();
      toast({
        title: "Enquiry created",
        description: "New enquiry has been added successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create enquiry.",
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<EnquiryFormData> }) => {
      return apiRequest(`/api/superadmin/enquiries/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/superadmin/enquiries"] });
      toast({
        title: "Enquiry updated",
        description: "Enquiry status has been updated.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update enquiry.",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest(`/api/superadmin/enquiries/${id}`, {
        method: "DELETE",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/superadmin/enquiries"] });
      toast({
        title: "Enquiry deleted",
        description: "The enquiry has been removed.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete enquiry.",
        variant: "destructive",
      });
    },
  });

  const convertMutation = useMutation({
    mutationFn: async ({ id, subdomain, adminPassword }: { id: string; subdomain: string; adminPassword: string }) => {
      return apiRequest(`/api/superadmin/enquiries/${id}/convert`, {
        method: "POST",
        body: JSON.stringify({
          tenantData: {
            name: convertingEnquiry?.companyName,
            subdomain,
            subscriptionTier: convertingEnquiry?.interestedPlan || "starter",
          },
          adminUserData: {
            email: convertingEnquiry?.contactEmail,
            fullName: convertingEnquiry?.contactName,
            password: adminPassword,
          },
        }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/superadmin/enquiries"] });
      setConvertingEnquiry(null);
      toast({
        title: "Enquiry converted",
        description: "The enquiry has been converted to a tenant successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to convert enquiry.",
        variant: "destructive",
      });
    },
  });

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "success" | "warning" | "destructive" | "secondary"> = {
      new: "default",
      contacted: "secondary",
      qualified: "warning",
      converted: "success",
      rejected: "destructive",
    };
    return <Badge variant={variants[status] || "default"}>{status}</Badge>;
  };

  const onSubmit = (data: EnquiryFormData) => {
    createMutation.mutate(data);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-muted-foreground">Loading enquiries...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold" data-testid="text-page-title">Enquiries & Leads</h1>
          <p className="text-muted-foreground">
            Manage incoming enquiries and convert them to tenants
          </p>
        </div>
        <Button onClick={() => setIsCreateDialogOpen(true)} data-testid="button-new-enquiry">
          <Plus className="h-4 w-4 mr-2" />
          New Enquiry
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[
          { label: "New", count: enquiries.filter(e => e.status === "new").length, variant: "default" },
          { label: "Qualified", count: enquiries.filter(e => e.status === "qualified").length, variant: "warning" },
          { label: "Converted", count: enquiries.filter(e => e.status === "converted").length, variant: "success" },
          { label: "Total", count: enquiries.length, variant: "secondary" },
        ].map((stat) => (
          <Card key={stat.label}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {stat.label} Enquiries
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stat.count}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Enquiries ({enquiries.length})</CardTitle>
          <CardDescription>
            Track and manage potential customers
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="border rounded-md">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Company</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Plan Interest</TableHead>
                  <TableHead>Received</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {enquiries.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                      No enquiries yet
                    </TableCell>
                  </TableRow>
                ) : (
                  enquiries.map((enquiry) => (
                    <TableRow key={enquiry.id} data-testid={`row-enquiry-${enquiry.id}`}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Building2 className="h-4 w-4 text-muted-foreground" />
                          <span className="font-medium">{enquiry.companyName}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <User className="h-4 w-4 text-muted-foreground" />
                          {enquiry.contactName}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Mail className="h-4 w-4 text-muted-foreground" />
                          {enquiry.contactEmail}
                        </div>
                      </TableCell>
                      <TableCell>{getStatusBadge(enquiry.status)}</TableCell>
                      <TableCell>
                        {enquiry.interestedPlan ? (
                          <Badge variant="outline">{enquiry.interestedPlan}</Badge>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {formatDistanceToNow(new Date(enquiry.createdAt), { addSuffix: true })}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setSelectedEnquiry(enquiry)}
                            data-testid={`button-view-${enquiry.id}`}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          {enquiry.status !== "converted" && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setConvertingEnquiry(enquiry)}
                              data-testid={`button-convert-${enquiry.id}`}
                            >
                              <CheckCircle2 className="h-4 w-4" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => deleteMutation.mutate(enquiry.id)}
                            data-testid={`button-delete-${enquiry.id}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Create Enquiry Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent className="max-w-2xl" data-testid="dialog-create-enquiry">
          <DialogHeader>
            <DialogTitle>New Enquiry</DialogTitle>
            <DialogDescription>
              Add a new enquiry or lead to the system
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="companyName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Company Name*</FormLabel>
                      <FormControl>
                        <Input {...field} data-testid="input-company-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="contactName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Contact Name*</FormLabel>
                      <FormControl>
                        <Input {...field} data-testid="input-contact-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="contactEmail"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email*</FormLabel>
                      <FormControl>
                        <Input type="email" {...field} data-testid="input-email" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="contactPhone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone</FormLabel>
                      <FormControl>
                        <Input {...field} data-testid="input-phone" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="interestedPlan"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Interested Plan</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-plan">
                            <SelectValue placeholder="Select plan" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="starter">Starter</SelectItem>
                          <SelectItem value="professional">Professional</SelectItem>
                          <SelectItem value="enterprise">Enterprise</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="expectedUsers"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Expected Users</FormLabel>
                      <FormControl>
                        <Input type="number" {...field} data-testid="input-expected-users" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="message"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Message</FormLabel>
                    <FormControl>
                      <Textarea {...field} rows={3} data-testid="textarea-message" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsCreateDialogOpen(false)}
                  data-testid="button-cancel"
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={createMutation.isPending} data-testid="button-submit">
                  {createMutation.isPending ? "Creating..." : "Create Enquiry"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* View Enquiry Details Dialog */}
      <Dialog open={!!selectedEnquiry} onOpenChange={() => setSelectedEnquiry(null)}>
        <DialogContent data-testid="dialog-view-enquiry">
          <DialogHeader>
            <DialogTitle>Enquiry Details</DialogTitle>
          </DialogHeader>
          {selectedEnquiry && (
            <div className="space-y-4">
              <div>
                <span className="text-sm text-muted-foreground">Company:</span>
                <div className="font-medium">{selectedEnquiry.companyName}</div>
              </div>
              <div>
                <span className="text-sm text-muted-foreground">Contact:</span>
                <div className="font-medium">{selectedEnquiry.contactName}</div>
              </div>
              <div>
                <span className="text-sm text-muted-foreground">Email:</span>
                <div className="font-medium">{selectedEnquiry.contactEmail}</div>
              </div>
              {selectedEnquiry.contactPhone && (
                <div>
                  <span className="text-sm text-muted-foreground">Phone:</span>
                  <div className="font-medium">{selectedEnquiry.contactPhone}</div>
                </div>
              )}
              {selectedEnquiry.message && (
                <div>
                  <span className="text-sm text-muted-foreground">Message:</span>
                  <div className="mt-1 p-3 bg-muted rounded-md">{selectedEnquiry.message}</div>
                </div>
              )}
              <div>
                <span className="text-sm text-muted-foreground">Status:</span>
                <div className="mt-1">
                  <Select
                    value={selectedEnquiry.status}
                    onValueChange={(value) => {
                      updateMutation.mutate({
                        id: selectedEnquiry.id,
                        data: { status: value as any },
                      });
                      setSelectedEnquiry({ ...selectedEnquiry, status: value as any });
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="new">New</SelectItem>
                      <SelectItem value="contacted">Contacted</SelectItem>
                      <SelectItem value="qualified">Qualified</SelectItem>
                      <SelectItem value="converted">Converted</SelectItem>
                      <SelectItem value="rejected">Rejected</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Convert to Tenant Dialog */}
      <Dialog open={!!convertingEnquiry} onOpenChange={() => setConvertingEnquiry(null)}>
        <DialogContent data-testid="dialog-convert-enquiry">
          <DialogHeader>
            <DialogTitle>Convert to Tenant</DialogTitle>
            <DialogDescription>
              This will create a new tenant account for {convertingEnquiry?.companyName}
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const formData = new FormData(e.currentTarget);
              const subdomain = formData.get("subdomain") as string;
              const password = formData.get("password") as string;
              if (convertingEnquiry && subdomain && password) {
                convertMutation.mutate({ id: convertingEnquiry.id, subdomain, adminPassword: password });
              }
            }}
          >
            <div className="space-y-4">
              <div>
                <FormLabel>Subdomain*</FormLabel>
                <Input
                  name="subdomain"
                  placeholder="company-name"
                  required
                  data-testid="input-subdomain"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Will be: [subdomain].app.com
                </p>
              </div>
              <div>
                <FormLabel>Admin Password*</FormLabel>
                <Input
                  name="password"
                  type="password"
                  placeholder="Set admin password"
                  required
                  data-testid="input-password"
                />
              </div>
            </div>
            <DialogFooter className="mt-6">
              <Button
                type="button"
                variant="outline"
                onClick={() => setConvertingEnquiry(null)}
                data-testid="button-cancel-convert"
              >
                Cancel
              </Button>
              <Button type="submit" disabled={convertMutation.isPending} data-testid="button-confirm-convert">
                {convertMutation.isPending ? "Converting..." : "Convert to Tenant"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
