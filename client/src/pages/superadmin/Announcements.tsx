import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { 
  Megaphone, 
  Plus, 
  Send, 
  Trash2, 
  Edit, 
  Mail,
  Bell,
  AlertTriangle,
  Info,
  Wrench,
  Sparkles,
  Loader2,
  Eye,
  Users
} from "lucide-react";
import { superAdminFetch } from "@/hooks/use-super-admin-auth";
import { format } from "date-fns";

interface Announcement {
  id: string;
  title: string;
  content: string;
  htmlContent?: string;
  type: "info" | "warning" | "critical" | "feature" | "maintenance";
  audience: "all" | "active" | "trial" | "suspended" | "selected";
  selectedTenantIds?: string;
  sendEmail: boolean;
  sendInApp: boolean;
  scheduledAt?: string;
  sentAt?: string;
  expiresAt?: string;
  isDraft: boolean;
  recipientCount: number;
  readCount: number;
  createdAt: string;
}

const typeIcons = {
  info: Info,
  warning: AlertTriangle,
  critical: AlertTriangle,
  feature: Sparkles,
  maintenance: Wrench,
};

const typeBadgeVariants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  info: "default",
  warning: "secondary",
  critical: "destructive",
  feature: "default",
  maintenance: "outline",
};

export default function Announcements() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [editingAnnouncement, setEditingAnnouncement] = useState<Announcement | null>(null);
  const [formData, setFormData] = useState({
    title: "",
    content: "",
    type: "info" as const,
    audience: "all" as const,
    sendEmail: false,
    sendInApp: true,
    isDraft: true,
  });

  const { data: announcements, isLoading, error, refetch } = useQuery<Announcement[]>({
    queryKey: ["/api/superadmin/announcements"],
    queryFn: async () => {
      console.log('[Announcements] Fetching announcements list...');
      const response = await superAdminFetch("/api/superadmin/announcements");
      console.log('[Announcements] Response status:', response.status);
      if (!response.ok) throw new Error("Failed to fetch announcements");
      const data = await response.json();
      console.log('[Announcements] Fetched data:', data?.length, 'items');
      return data;
    },
    staleTime: 0,
    refetchOnMount: true,
  });

  // Log query state for debugging
  console.log('[Announcements] Query state - isLoading:', isLoading, 'error:', error, 'data length:', announcements?.length);

  // Debug: Show raw data count
  if (announcements) {
    console.log('[Announcements] First item:', JSON.stringify(announcements[0]));
  }

  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      try {
        console.log('[Create Announcement] Starting request with data:', data);
        const response = await superAdminFetch("/api/superadmin/announcements", {
          method: "POST",
          body: JSON.stringify(data),
        });
        console.log('[Create Announcement] Response status:', response.status, 'ok:', response.ok);
        if (!response.ok) {
          const errorText = await response.text();
          console.error('[Create Announcement] Error response:', errorText);
          throw new Error("Failed to create announcement");
        }
        const result = await response.json();
        console.log('[Create Announcement] Success result:', result);
        return result;
      } catch (err) {
        console.error('[Create Announcement] Exception caught:', err);
        throw err;
      }
    },
    onSuccess: (data) => {
      console.log('[Create Announcement] onSuccess called with:', data);
      queryClient.invalidateQueries({ queryKey: ["/api/superadmin/announcements"] });
      setShowCreateDialog(false);
      resetForm();
      toast({ title: "Announcement created" });
    },
    onError: (error) => {
      console.error('[Create Announcement] onError called:', error);
      toast({ title: "Failed to create announcement", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: typeof formData }) => {
      const response = await superAdminFetch(`/api/superadmin/announcements/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!response.ok) throw new Error("Failed to update announcement");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/superadmin/announcements"] });
      setEditingAnnouncement(null);
      resetForm();
      toast({ title: "Announcement updated" });
    },
    onError: () => {
      toast({ title: "Failed to update announcement", variant: "destructive" });
    },
  });

  const sendMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await superAdminFetch(`/api/superadmin/announcements/${id}/send`, {
        method: "POST",
      });
      if (!response.ok) throw new Error("Failed to send announcement");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/superadmin/announcements"] });
      toast({ title: "Announcement sent successfully" });
    },
    onError: () => {
      toast({ title: "Failed to send announcement", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await superAdminFetch(`/api/superadmin/announcements/${id}`, {
        method: "DELETE",
      });
      if (!response.ok) throw new Error("Failed to delete announcement");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/superadmin/announcements"] });
      toast({ title: "Announcement deleted" });
    },
    onError: () => {
      toast({ title: "Failed to delete announcement", variant: "destructive" });
    },
  });

  const resetForm = () => {
    setFormData({
      title: "",
      content: "",
      type: "info",
      audience: "all",
      sendEmail: false,
      sendInApp: true,
      isDraft: true,
    });
  };

  const handleEdit = (announcement: Announcement) => {
    setEditingAnnouncement(announcement);
    setFormData({
      title: announcement.title,
      content: announcement.content,
      type: announcement.type,
      audience: announcement.audience,
      sendEmail: announcement.sendEmail,
      sendInApp: announcement.sendInApp,
      isDraft: announcement.isDraft,
    });
  };

  const handleSubmit = () => {
    if (editingAnnouncement) {
      updateMutation.mutate({ id: editingAnnouncement.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  return (
    <div className="space-y-6" data-testid="page-announcements">
      {/* Debug banner - remove after fixing */}
      <div className="bg-yellow-100 dark:bg-yellow-900 p-4 rounded-md text-sm">
        Debug: isLoading={String(isLoading)}, error={error ? 'YES' : 'NO'}, 
        announcements={announcements ? announcements.length : 'undefined'}
      </div>
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Announcements</h1>
          <p className="text-muted-foreground">
            Send bulk email and in-app announcements to tenants
          </p>
        </div>
        <Dialog open={showCreateDialog || !!editingAnnouncement} onOpenChange={(open) => {
          if (!open) {
            setShowCreateDialog(false);
            setEditingAnnouncement(null);
            resetForm();
          }
        }}>
          <DialogTrigger asChild>
            <Button onClick={() => setShowCreateDialog(true)} data-testid="button-create-announcement">
              <Plus className="h-4 w-4 mr-2" />
              Create Announcement
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>
                {editingAnnouncement ? "Edit Announcement" : "Create Announcement"}
              </DialogTitle>
              <DialogDescription>
                Create an announcement to send to your tenants
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="title">Title</Label>
                <Input
                  id="title"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="Announcement title"
                  data-testid="input-announcement-title"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="content">Content</Label>
                <Textarea
                  id="content"
                  value={formData.content}
                  onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                  placeholder="Write your announcement..."
                  rows={5}
                  data-testid="input-announcement-content"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Type</Label>
                  <Select 
                    value={formData.type} 
                    onValueChange={(value: any) => setFormData({ ...formData, type: value })}
                  >
                    <SelectTrigger data-testid="select-announcement-type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="info">Info</SelectItem>
                      <SelectItem value="warning">Warning</SelectItem>
                      <SelectItem value="critical">Critical</SelectItem>
                      <SelectItem value="feature">Feature</SelectItem>
                      <SelectItem value="maintenance">Maintenance</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Audience</Label>
                  <Select 
                    value={formData.audience} 
                    onValueChange={(value: any) => setFormData({ ...formData, audience: value })}
                  >
                    <SelectTrigger data-testid="select-announcement-audience">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Tenants</SelectItem>
                      <SelectItem value="active">Active Only</SelectItem>
                      <SelectItem value="trial">Trial Only</SelectItem>
                      <SelectItem value="suspended">Suspended Only</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex items-center gap-6">
                <div className="flex items-center gap-2">
                  <Switch
                    id="sendEmail"
                    checked={formData.sendEmail}
                    onCheckedChange={(checked) => setFormData({ ...formData, sendEmail: checked })}
                  />
                  <Label htmlFor="sendEmail" className="flex items-center gap-1">
                    <Mail className="h-4 w-4" /> Send Email
                  </Label>
                </div>
                <div className="flex items-center gap-2">
                  <Switch
                    id="sendInApp"
                    checked={formData.sendInApp}
                    onCheckedChange={(checked) => setFormData({ ...formData, sendInApp: checked })}
                  />
                  <Label htmlFor="sendInApp" className="flex items-center gap-1">
                    <Bell className="h-4 w-4" /> In-App
                  </Label>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button 
                variant="outline" 
                onClick={() => {
                  setShowCreateDialog(false);
                  setEditingAnnouncement(null);
                  resetForm();
                }}
              >
                Cancel
              </Button>
              <Button 
                onClick={handleSubmit}
                disabled={createMutation.isPending || updateMutation.isPending || !formData.title || !formData.content}
                data-testid="button-save-announcement"
              >
                {(createMutation.isPending || updateMutation.isPending) && (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                )}
                {editingAnnouncement ? "Update" : "Create"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {error ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <AlertTriangle className="h-12 w-12 text-destructive mb-4" />
            <h3 className="text-lg font-medium">Error loading announcements</h3>
            <p className="text-muted-foreground text-center max-w-sm mt-2">
              {error instanceof Error ? error.message : 'Unknown error'}
            </p>
            <Button onClick={() => refetch()} className="mt-4">
              Try Again
            </Button>
          </CardContent>
        </Card>
      ) : isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardHeader>
                <Skeleton className="h-6 w-48" />
                <Skeleton className="h-4 w-32" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-20 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : !announcements || announcements.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Megaphone className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium">No announcements yet</h3>
            <p className="text-muted-foreground text-center max-w-sm mt-2">
              Create your first announcement to communicate with your tenants
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {announcements?.map((announcement) => {
            const TypeIcon = typeIcons[announcement.type];
            return (
              <Card key={announcement.id} data-testid={`card-announcement-${announcement.id}`}>
                <CardHeader className="flex flex-row items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <TypeIcon className="h-5 w-5 mt-1 text-muted-foreground" />
                    <div>
                      <CardTitle className="text-lg">{announcement.title}</CardTitle>
                      <CardDescription className="flex items-center gap-2 flex-wrap mt-1">
                        <Badge variant={typeBadgeVariants[announcement.type]}>
                          {announcement.type}
                        </Badge>
                        <Badge variant="outline">
                          {announcement.audience === "all" ? "All Tenants" : announcement.audience}
                        </Badge>
                        {announcement.isDraft && (
                          <Badge variant="secondary">Draft</Badge>
                        )}
                        {announcement.sentAt && (
                          <span className="text-xs">
                            Sent {format(new Date(announcement.sentAt), "MMM d, yyyy")}
                          </span>
                        )}
                      </CardDescription>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {announcement.isDraft && (
                      <Button
                        size="sm"
                        onClick={() => sendMutation.mutate(announcement.id)}
                        disabled={sendMutation.isPending}
                        data-testid={`button-send-${announcement.id}`}
                      >
                        {sendMutation.isPending ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Send className="h-4 w-4" />
                        )}
                        <span className="ml-1">Send</span>
                      </Button>
                    )}
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => handleEdit(announcement)}
                      data-testid={`button-edit-${announcement.id}`}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => deleteMutation.mutate(announcement.id)}
                      disabled={deleteMutation.isPending}
                      data-testid={`button-delete-${announcement.id}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground whitespace-pre-wrap">
                    {announcement.content}
                  </p>
                  {announcement.sentAt && (
                    <div className="flex items-center gap-4 mt-4 pt-4 border-t">
                      <div className="flex items-center gap-1 text-sm">
                        <Users className="h-4 w-4 text-muted-foreground" />
                        <span>{announcement.recipientCount} recipients</span>
                      </div>
                      <div className="flex items-center gap-1 text-sm">
                        <Eye className="h-4 w-4 text-muted-foreground" />
                        <span>{announcement.readCount} read</span>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
