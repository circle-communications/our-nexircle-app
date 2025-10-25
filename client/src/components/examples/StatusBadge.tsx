import StatusBadge from "../StatusBadge";

export default function StatusBadgeExample() {
  return (
    <div className="flex flex-wrap gap-3 p-6">
      <StatusBadge status="draft" type="invoice" />
      <StatusBadge status="sent" type="invoice" />
      <StatusBadge status="paid" type="invoice" />
      <StatusBadge status="overdue" type="invoice" />
      <StatusBadge status="partial" type="invoice" />
      <StatusBadge status="accepted" type="estimate" />
      <StatusBadge status="rejected" type="estimate" />
    </div>
  );
}
