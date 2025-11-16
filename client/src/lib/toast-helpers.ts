import { toast } from "@/hooks/use-toast";
import { ToastAction } from "@/components/ui/toast";

export interface EnhancedToastOptions {
  title: string;
  description?: string;
  variant?: "default" | "destructive";
  actionLabel?: string;
  onAction?: () => void;
  duration?: number;
}

export function showSuccessToast(options: EnhancedToastOptions) {
  const { title, description, actionLabel, onAction, duration = 5000 } = options;
  
  toast({
    title,
    description,
    duration,
    action: actionLabel && onAction ? (
      <ToastAction altText={actionLabel} onClick={onAction}>
        {actionLabel}
      </ToastAction>
    ) : undefined,
  });
}

export function showErrorToast(options: EnhancedToastOptions) {
  const { title, description, actionLabel, onAction, duration = 5000 } = options;
  
  toast({
    title,
    description,
    variant: "destructive",
    duration,
    action: actionLabel && onAction ? (
      <ToastAction altText={actionLabel} onClick={onAction}>
        {actionLabel}
      </ToastAction>
    ) : undefined,
  });
}

export function showUndoToast(title: string, onUndo: () => void, description?: string) {
  toast({
    title,
    description,
    duration: 5000,
    action: (
      <ToastAction altText="Undo" onClick={onUndo}>
        Undo
      </ToastAction>
    ),
  });
}

export function showInfoToast(title: string, description?: string, actionLabel?: string, onAction?: () => void) {
  toast({
    title,
    description,
    duration: 5000,
    action: actionLabel && onAction ? (
      <ToastAction altText={actionLabel} onClick={onAction}>
        {actionLabel}
      </ToastAction>
    ) : undefined,
  });
}
