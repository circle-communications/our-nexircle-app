import KPICard from "../KPICard";
import { DollarSign, FileText, CheckCircle, Clock } from "lucide-react";

export default function KPICardExample() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 p-6">
      <KPICard
        title="Total Revenue"
        value="$45,231"
        icon={DollarSign}
        trend={{ value: "12.5% from last month", positive: true }}
      />
      <KPICard
        title="Total Invoices"
        value="142"
        icon={FileText}
        trend={{ value: "8 new this week", positive: true }}
      />
      <KPICard title="Paid Invoices" value="98" icon={CheckCircle} />
      <KPICard
        title="Pending Payment"
        value="$12,450"
        icon={Clock}
        trend={{ value: "5 overdue", positive: false }}
      />
    </div>
  );
}
