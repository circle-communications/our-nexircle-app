import EmptyState from "../EmptyState";
import { FileText } from "lucide-react";

export default function EmptyStateExample() {
  return (
    <div className="p-6">
      <EmptyState
        icon={FileText}
        title="No invoices yet"
        description="Get started by creating your first invoice. You can add clients, items, and track payments all in one place."
        actionLabel="Create Invoice"
        onAction={() => console.log("Create invoice clicked")}
      />
    </div>
  );
}
