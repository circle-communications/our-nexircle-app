import { MoreHorizontal, Edit, Trash2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useState } from "react";

interface RowAction {
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
  variant?: "default" | "destructive";
  requiresConfirmation?: boolean;
  confirmationTitle?: string;
  confirmationDescription?: string;
}

interface RowActionsDropdownProps {
  actions: RowAction[];
  rowId: string;
}

export default function RowActionsDropdown({ actions, rowId }: RowActionsDropdownProps) {
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [pendingAction, setPendingAction] = useState<RowAction | null>(null);

  const handleActionClick = (action: RowAction) => {
    if (action.requiresConfirmation) {
      setPendingAction(action);
      setShowDeleteDialog(true);
    } else {
      action.onClick();
    }
  };

  const handleConfirm = () => {
    if (pendingAction) {
      pendingAction.onClick();
      setPendingAction(null);
    }
    setShowDeleteDialog(false);
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            data-testid={`button-row-actions-${rowId}`}
          >
            <MoreHorizontal className="h-4 w-4" />
            <span className="sr-only">Open menu</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuLabel>Actions</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {actions.map((action, index) => (
            <DropdownMenuItem
              key={index}
              onClick={() => handleActionClick(action)}
              className={action.variant === "destructive" ? "text-destructive" : ""}
              data-testid={`menu-item-${action.label.toLowerCase().replace(/\s+/g, '-')}-${rowId}`}
            >
              {action.icon && <span className="mr-2">{action.icon}</span>}
              {action.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pendingAction?.confirmationTitle || "Are you sure?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pendingAction?.confirmationDescription || 
                "This action cannot be undone. This will permanently delete this item."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirm}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

// Pre-configured action creators for common use cases
export const createEditAction = (onEdit: () => void): RowAction => ({
  label: "Edit",
  icon: <Edit className="h-4 w-4" />,
  onClick: onEdit,
});

export const createDeleteAction = (
  onDelete: () => void,
  itemName?: string
): RowAction => ({
  label: "Delete",
  icon: <Trash2 className="h-4 w-4" />,
  onClick: onDelete,
  variant: "destructive",
  requiresConfirmation: true,
  confirmationTitle: `Delete ${itemName || "item"}?`,
  confirmationDescription: `This action cannot be undone. This will permanently delete this ${itemName || "item"}.`,
});

export const createStatusChangeAction = (
  label: string,
  onStatusChange: () => void
): RowAction => ({
  label,
  icon: <RefreshCw className="h-4 w-4" />,
  onClick: onStatusChange,
});
