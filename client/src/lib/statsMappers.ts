import { StatsIcons } from "@/components/AnalyticsDialog";

export const invoiceStatsMapper = (data: any, currencySymbol: string = "$") => {
  return [
    {
      title: "Total Invoices",
      value: data.total || 0,
      icon: StatsIcons.FileText,
      subtitle: "Active invoices"
    },
    {
      title: "Paid Invoices",
      value: data.paid || 0,
      icon: StatsIcons.CheckCircle,
      subtitle: `${data.total > 0 ? Math.round((data.paid / data.total) * 100) : 0}% payment rate`
    },
    {
      title: "Overdue",
      value: data.overdue || 0,
      icon: StatsIcons.Clock,
      subtitle: "Past due date"
    },
    {
      title: "Draft",
      value: data.draft || 0,
      icon: StatsIcons.FileText,
      subtitle: "Unpublished invoices"
    },
    {
      title: "Total Revenue",
      value: `${currencySymbol}${parseFloat(data.totalRevenue || "0").toFixed(2)}`,
      icon: StatsIcons.DollarSign,
      subtitle: "From paid invoices"
    }
  ];
};

export const estimateStatsMapper = (data: any, currencySymbol: string = "$") => {
  return [
    {
      title: "Total Estimates",
      value: data.total || 0,
      icon: StatsIcons.FileText,
      subtitle: "All estimates"
    },
    {
      title: "Draft",
      value: data.draft || 0,
      icon: StatsIcons.FileText,
      subtitle: "Unpublished estimates"
    },
    {
      title: "Sent",
      value: data.sent || 0,
      icon: StatsIcons.Clock,
      subtitle: "Awaiting response"
    },
    {
      title: "Accepted",
      value: data.accepted || 0,
      icon: StatsIcons.CheckCircle,
      subtitle: `${data.total > 0 ? Math.round((data.accepted / data.total) * 100) : 0}% acceptance rate`
    },
    {
      title: "Rejected",
      value: data.rejected || 0,
      icon: StatsIcons.XCircle,
      subtitle: "Declined by clients"
    },
    {
      title: "Converted",
      value: data.converted || 0,
      icon: StatsIcons.CheckCircle,
      subtitle: "Turned into invoices"
    },
    {
      title: "Total Value",
      value: `${currencySymbol}${parseFloat(data.totalValue || "0").toFixed(2)}`,
      icon: StatsIcons.DollarSign,
      subtitle: "Combined estimate value"
    }
  ];
};

export const paymentStatsMapper = (data: any, currencySymbol: string = "$") => {
  const stats = [
    {
      title: "Total Payments",
      value: data.total || 0,
      icon: StatsIcons.DollarSign,
      subtitle: "All recorded payments"
    },
    {
      title: "Total Amount",
      value: `${currencySymbol}${parseFloat(data.totalAmount || "0").toFixed(2)}`,
      icon: StatsIcons.DollarSign,
      subtitle: "Total payments received"
    }
  ];

  // Add payment method breakdown
  if (data.byMethod && Object.keys(data.byMethod).length > 0) {
    Object.entries(data.byMethod).forEach(([method, info]: [string, any]) => {
      stats.push({
        title: `${method.charAt(0).toUpperCase() + method.slice(1)}`,
        value: `${currencySymbol}${parseFloat(info.amount || "0").toFixed(2)}`,
        icon: StatsIcons.DollarSign,
        subtitle: `${info.count} payment${info.count !== 1 ? 's' : ''}`
      });
    });
  }

  return stats;
};

export const expenseStatsMapper = (data: any, currencySymbol: string = "$") => {
  return [
    {
      title: "Total Expenses",
      value: data.total || 0,
      icon: StatsIcons.FileText,
      subtitle: "All expense records"
    },
    {
      title: "Total Amount",
      value: `${currencySymbol}${parseFloat(data.totalAmount || "0").toFixed(2)}`,
      icon: StatsIcons.DollarSign,
      subtitle: "Total expenses"
    }
  ];
};

export const recurringInvoiceStatsMapper = (data: any, currencySymbol: string = "$") => {
  const stats = [
    {
      title: "Total Templates",
      value: data.total || 0,
      icon: StatsIcons.FileText,
      subtitle: "Recurring invoice templates"
    },
    {
      title: "Active",
      value: data.active || 0,
      icon: StatsIcons.CheckCircle,
      subtitle: "Currently enabled"
    },
    {
      title: "Paused",
      value: data.paused || 0,
      icon: StatsIcons.Clock,
      subtitle: "Temporarily disabled"
    },
    {
      title: "Template Value",
      value: `${currencySymbol}${parseFloat(data.totalValue || "0").toFixed(2)}`,
      icon: StatsIcons.DollarSign,
      subtitle: "Combined template value"
    }
  ];

  // Add frequency breakdown
  if (data.byFrequency && Object.keys(data.byFrequency).length > 0) {
    Object.entries(data.byFrequency).forEach(([frequency, count]: [string, any]) => {
      stats.push({
        title: frequency.charAt(0).toUpperCase() + frequency.slice(1),
        value: count || 0,
        icon: StatsIcons.Calendar,
        subtitle: `${frequency} templates`
      });
    });
  }

  return stats;
};

export const deliveryNoteStatsMapper = (data: any) => {
  return [
    {
      title: "Total Deliveries",
      value: data.total || 0,
      icon: StatsIcons.Package,
      subtitle: "All delivery notes"
    },
    {
      title: "Pending",
      value: data.pending || 0,
      icon: StatsIcons.Clock,
      subtitle: "Awaiting shipment"
    },
    {
      title: "In Transit",
      value: data.inTransit || 0,
      icon: StatsIcons.TrendingUp,
      subtitle: "Currently shipping"
    },
    {
      title: "Delivered",
      value: data.delivered || 0,
      icon: StatsIcons.CheckCircle,
      subtitle: `${data.total > 0 ? Math.round((data.delivered / data.total) * 100) : 0}% success rate`
    },
    {
      title: "Failed",
      value: data.failed || 0,
      icon: StatsIcons.XCircle,
      subtitle: "Delivery failed"
    }
  ];
};

export const clientStatsMapper = (data: any, currencySymbol: string = "$") => {
  return [
    {
      title: "Total Clients",
      value: data.total || 0,
      icon: StatsIcons.Users,
      subtitle: "All registered clients"
    },
    {
      title: "Active Clients",
      value: data.withInvoices || 0,
      icon: StatsIcons.CheckCircle,
      subtitle: "Clients with paid invoices"
    },
    {
      title: "Total Revenue",
      value: `${currencySymbol}${parseFloat(data.totalRevenue || "0").toFixed(2)}`,
      icon: StatsIcons.DollarSign,
      subtitle: "From all clients"
    },
    {
      title: "Average Revenue",
      value: `${currencySymbol}${parseFloat(data.averageRevenue || "0").toFixed(2)}`,
      icon: StatsIcons.TrendingUp,
      subtitle: "Per active client"
    }
  ];
};

export const itemStatsMapper = (data: any, currencySymbol: string = "$") => {
  const stats = [
    {
      title: "Total Items",
      value: data.total || 0,
      icon: StatsIcons.Package,
      subtitle: "Items in catalog"
    },
    {
      title: "Total Value",
      value: `${currencySymbol}${parseFloat(data.totalValue || "0").toFixed(2)}`,
      icon: StatsIcons.DollarSign,
      subtitle: "Combined item value"
    },
    {
      title: "Average Price",
      value: `${currencySymbol}${parseFloat(data.averagePrice || "0").toFixed(2)}`,
      icon: StatsIcons.TrendingUp,
      subtitle: "Per item"
    }
  ];

  // Add most used items
  if (data.mostUsed && data.mostUsed.length > 0) {
    data.mostUsed.slice(0, 3).forEach((item: any, index: number) => {
      stats.push({
        title: `#${index + 1} ${item.itemName}`,
        value: item.usageCount,
        icon: StatsIcons.Package,
        subtitle: `Used ${item.usageCount} time${item.usageCount !== 1 ? 's' : ''}`
      });
    });
  }

  return stats;
};
