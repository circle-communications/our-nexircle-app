import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { X, Bell, AlertTriangle, Info, Megaphone, Sparkles, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/queryClient";
import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";

interface Announcement {
  id: string;
  title: string;
  content: string;
  type: "info" | "warning" | "critical" | "feature" | "maintenance";
  sentAt: string;
}

export function AnnouncementBanner() {
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());

  const { data: announcements = [], isLoading } = useQuery<Announcement[]>({
    queryKey: ["/api/announcements"],
    refetchInterval: 60000,
    enabled: isAuthenticated,
  });

  const markReadMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("POST", `/api/announcements/${id}/read`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/announcements"] });
    },
  });

  const handleDismiss = (id: string) => {
    setDismissedIds((prev) => new Set(prev).add(id));
    markReadMutation.mutate(id);
  };

  const visibleAnnouncements = announcements.filter(
    (a) => !dismissedIds.has(a.id)
  );

  if (isLoading || visibleAnnouncements.length === 0) {
    return null;
  }

  const getIcon = (type: string) => {
    switch (type) {
      case "warning":
      case "critical":
        return <AlertTriangle className="h-4 w-4" />;
      case "feature":
        return <Sparkles className="h-4 w-4" />;
      case "maintenance":
        return <Wrench className="h-4 w-4" />;
      default:
        return <Info className="h-4 w-4" />;
    }
  };

  const getStyles = (type: string) => {
    switch (type) {
      case "critical":
        return "bg-destructive text-destructive-foreground";
      case "warning":
        return "bg-orange-500 text-white dark:bg-orange-600";
      case "feature":
        return "bg-primary text-primary-foreground";
      case "maintenance":
        return "bg-yellow-500 text-black dark:bg-yellow-600";
      default:
        return "bg-muted text-muted-foreground";
    }
  };

  return (
    <div className="space-y-1">
      {visibleAnnouncements.slice(0, 3).map((announcement) => (
        <div
          key={announcement.id}
          className={`flex items-center justify-between gap-4 px-4 py-2 text-sm ${getStyles(
            announcement.type
          )}`}
          data-testid={`announcement-banner-${announcement.id}`}
        >
          <div className="flex items-center gap-2 flex-1 min-w-0">
            {getIcon(announcement.type)}
            <span className="font-medium truncate">{announcement.title}</span>
            <span className="hidden sm:inline text-xs opacity-80 truncate">
              - {announcement.content}
            </span>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 shrink-0 hover:bg-white/20"
            onClick={() => handleDismiss(announcement.id)}
            data-testid={`button-dismiss-announcement-${announcement.id}`}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      ))}
    </div>
  );
}
