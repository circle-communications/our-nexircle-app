import { Badge } from "@/components/ui/badge";

type InvoiceStatus = "draft" | "sent" | "viewed" | "partially_paid" | "paid" | "overdue" | "cancelled";
type EstimateStatus = "draft" | "sent" | "viewed" | "accepted" | "rejected" | "expired" | "converted";
type DeliveryStatus = "draft" | "dispatched" | "out_for_delivery" | "delivered" | "returned" | "cancelled";
type RecurringStatus = "active" | "paused";
type CreditNoteStatus = "draft" | "issued" | "applied" | "cancelled";

interface StatusBadgeProps {
  status: InvoiceStatus | EstimateStatus | DeliveryStatus | RecurringStatus | CreditNoteStatus;
  type: "invoice" | "estimate" | "delivery" | "recurring" | "creditNote";
}

export default function StatusBadge({ status, type }: StatusBadgeProps) {
  const getStatusColor = () => {
    if (type === "invoice") {
      switch (status as InvoiceStatus) {
        case "paid":
          return "bg-invoice-paid/10 text-invoice-paid border-invoice-paid/20";
        case "sent":
          return "bg-invoice-sent/10 text-invoice-sent border-invoice-sent/20";
        case "viewed":
          return "bg-invoice-sent/10 text-invoice-sent border-invoice-sent/20";
        case "overdue":
          return "bg-invoice-overdue/10 text-invoice-overdue border-invoice-overdue/20";
        case "partially_paid":
          return "bg-invoice-partial/10 text-invoice-partial border-invoice-partial/20";
        case "cancelled":
          return "bg-invoice-draft/10 text-invoice-draft border-invoice-draft/20";
        case "draft":
          return "bg-invoice-draft/10 text-invoice-draft border-invoice-draft/20";
      }
    } else if (type === "estimate") {
      switch (status as EstimateStatus) {
        case "accepted":
          return "bg-estimate-accepted/10 text-estimate-accepted border-estimate-accepted/20";
        case "sent":
          return "bg-estimate-sent/10 text-estimate-sent border-estimate-sent/20";
        case "viewed":
          return "bg-estimate-sent/10 text-estimate-sent border-estimate-sent/20";
        case "rejected":
          return "bg-estimate-rejected/10 text-estimate-rejected border-estimate-rejected/20";
        case "expired":
          return "bg-estimate-rejected/10 text-estimate-rejected border-estimate-rejected/20";
        case "converted":
          return "bg-estimate-accepted/10 text-estimate-accepted border-estimate-accepted/20";
        case "draft":
          return "bg-estimate-draft/10 text-estimate-draft border-estimate-draft/20";
      }
    } else if (type === "recurring") {
      switch (status as RecurringStatus) {
        case "active":
          return "bg-invoice-paid/10 text-invoice-paid border-invoice-paid/20";
        case "paused":
          return "bg-invoice-draft/10 text-invoice-draft border-invoice-draft/20";
      }
    } else if (type === "creditNote") {
      switch (status as CreditNoteStatus) {
        case "draft":
          return "bg-invoice-sent/10 text-invoice-sent border-invoice-sent/20";
        case "issued":
          return "bg-invoice-partial/10 text-invoice-partial border-invoice-partial/20";
        case "applied":
          return "bg-invoice-paid/10 text-invoice-paid border-invoice-paid/20";
        case "cancelled":
          return "bg-invoice-overdue/10 text-invoice-overdue border-invoice-overdue/20";
      }
    } else {
      switch (status as DeliveryStatus) {
        case "delivered":
          return "bg-invoice-paid/10 text-invoice-paid border-invoice-paid/20";
        case "out_for_delivery":
          return "bg-invoice-sent/10 text-invoice-sent border-invoice-sent/20";
        case "dispatched":
          return "bg-estimate-sent/10 text-estimate-sent border-estimate-sent/20";
        case "returned":
          return "bg-invoice-partial/10 text-invoice-partial border-invoice-partial/20";
        case "draft":
          return "bg-invoice-draft/10 text-invoice-draft border-invoice-draft/20";
        case "cancelled":
          return "bg-invoice-overdue/10 text-invoice-overdue border-invoice-overdue/20";
      }
    }
  };

  const getStatusLabel = () => {
    if (status === "partially_paid") return "Partial";
    if (status === "out_for_delivery") return "Out for Delivery";
    return status;
  };

  return (
    <Badge variant="outline" className={`${getStatusColor()} capitalize`} data-testid={`badge-status-${status}`}>
      {getStatusLabel()}
    </Badge>
  );
}
