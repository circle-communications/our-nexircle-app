import { Badge } from "@/components/ui/badge";
import {
  CheckCircle2,
  Circle,
  Clock,
  Send,
  Eye,
  AlertCircle,
  XCircle,
  DollarSign,
  Truck,
  Package,
  Play,
  Pause,
  FileCheck,
  FileX,
} from "lucide-react";

type InvoiceStatus = "draft" | "sent" | "viewed" | "partially_paid" | "paid" | "overdue" | "cancelled";
type EstimateStatus = "draft" | "sent" | "viewed" | "accepted" | "rejected" | "expired" | "converted";
type DeliveryStatus = "draft" | "dispatched" | "out_for_delivery" | "delivered" | "returned" | "cancelled";
type RecurringStatus = "active" | "paused";
type CreditNoteStatus = "draft" | "issued" | "applied" | "cancelled";

interface StatusBadgeProps {
  status: InvoiceStatus | EstimateStatus | DeliveryStatus | RecurringStatus | CreditNoteStatus;
  type: "invoice" | "estimate" | "delivery" | "recurring" | "creditNote";
  showIcon?: boolean;
  glow?: boolean;
}

export default function StatusBadge({ status, type, showIcon = true, glow = false }: StatusBadgeProps) {
  const getStatusIcon = () => {
    if (!showIcon) return null;

    if (type === "invoice") {
      switch (status as InvoiceStatus) {
        case "paid":
          return <CheckCircle2 className="w-3.5 h-3.5" />;
        case "sent":
          return <Send className="w-3.5 h-3.5" />;
        case "viewed":
          return <Eye className="w-3.5 h-3.5" />;
        case "overdue":
          return <AlertCircle className="w-3.5 h-3.5" />;
        case "partially_paid":
          return <DollarSign className="w-3.5 h-3.5" />;
        case "cancelled":
          return <XCircle className="w-3.5 h-3.5" />;
        case "draft":
          return <Circle className="w-3.5 h-3.5" />;
      }
    } else if (type === "estimate") {
      switch (status as EstimateStatus) {
        case "accepted":
          return <CheckCircle2 className="w-3.5 h-3.5" />;
        case "sent":
          return <Send className="w-3.5 h-3.5" />;
        case "viewed":
          return <Eye className="w-3.5 h-3.5" />;
        case "rejected":
          return <XCircle className="w-3.5 h-3.5" />;
        case "expired":
          return <Clock className="w-3.5 h-3.5" />;
        case "converted":
          return <CheckCircle2 className="w-3.5 h-3.5" />;
        case "draft":
          return <Circle className="w-3.5 h-3.5" />;
      }
    } else if (type === "recurring") {
      switch (status as RecurringStatus) {
        case "active":
          return <Play className="w-3.5 h-3.5" />;
        case "paused":
          return <Pause className="w-3.5 h-3.5" />;
      }
    } else if (type === "creditNote") {
      switch (status as CreditNoteStatus) {
        case "draft":
          return <Circle className="w-3.5 h-3.5" />;
        case "issued":
          return <Send className="w-3.5 h-3.5" />;
        case "applied":
          return <FileCheck className="w-3.5 h-3.5" />;
        case "cancelled":
          return <FileX className="w-3.5 h-3.5" />;
      }
    } else {
      switch (status as DeliveryStatus) {
        case "delivered":
          return <CheckCircle2 className="w-3.5 h-3.5" />;
        case "out_for_delivery":
          return <Truck className="w-3.5 h-3.5" />;
        case "dispatched":
          return <Package className="w-3.5 h-3.5" />;
        case "returned":
          return <AlertCircle className="w-3.5 h-3.5" />;
        case "draft":
          return <Circle className="w-3.5 h-3.5" />;
        case "cancelled":
          return <XCircle className="w-3.5 h-3.5" />;
      }
    }
    return null;
  };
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

  const glowClass = glow ? "badge-glow" : "";

  return (
    <Badge 
      variant="outline" 
      className={`${getStatusColor()} ${glowClass} capitalize flex items-center gap-1.5 font-medium`} 
      data-testid={`badge-status-${status}`}
    >
      {getStatusIcon()}
      <span>{getStatusLabel()}</span>
    </Badge>
  );
}
