import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Search, Receipt } from "lucide-react";
import { Link } from "wouter";
import { useState } from "react";
import StatusBadge from "@/components/StatusBadge";
import EmptyState from "@/components/EmptyState";

export default function Estimates() {
  //todo: remove mock functionality
  const [searchQuery, setSearchQuery] = useState("");

  const estimates = [
    {
      id: "EST-001",
      clientName: "Acme Corporation",
      amount: 5000,
      status: "sent" as const,
      date: "2024-01-15",
      validUntil: "2024-02-15",
    },
    {
      id: "EST-002",
      clientName: "Tech Solutions Inc",
      amount: 3500,
      status: "accepted" as const,
      date: "2024-01-20",
      validUntil: "2024-02-20",
    },
    {
      id: "EST-003",
      clientName: "Marketing Pro",
      amount: 2200,
      status: "draft" as const,
      date: "2024-01-22",
      validUntil: "2024-02-22",
    },
  ];

  const filteredEstimates = estimates.filter((estimate) =>
    estimate.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
    estimate.clientName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold mb-2">Estimates</h1>
          <p className="text-muted-foreground">Create and manage project estimates</p>
        </div>
        <Link href="/estimates/new">
          <Button data-testid="button-create-estimate">
            <Plus className="w-4 h-4 mr-2" />
            Create Estimate
          </Button>
        </Link>
      </div>

      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <Input
            placeholder="Search estimates..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
            data-testid="input-search-estimates"
          />
        </div>
      </div>

      {filteredEstimates.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="No estimates found"
          description="Create your first estimate to send quotes to potential clients."
          actionLabel="Create Estimate"
          onAction={() => console.log("Create estimate")}
        />
      ) : (
        <div className="space-y-3">
          {filteredEstimates.map((estimate) => (
            <Card key={estimate.id} className="hover-elevate active-elevate-2" data-testid={`card-estimate-${estimate.id}`}>
              <CardContent className="p-6">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                  <div className="flex items-start gap-4 flex-1">
                    <div className="flex items-center justify-center w-12 h-12 rounded-lg bg-primary/10 text-primary">
                      <Receipt className="w-6 h-6" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-1 flex-wrap">
                        <Link href={`/estimates/${estimate.id}`}>
                          <h3 className="font-semibold hover:text-primary">{estimate.id}</h3>
                        </Link>
                        <StatusBadge status={estimate.status} type="estimate" />
                      </div>
                      <p className="text-sm text-muted-foreground mb-2">{estimate.clientName}</p>
                      <div className="flex items-center gap-4 flex-wrap">
                        <span className="text-xs text-muted-foreground">
                          Created: {new Date(estimate.date).toLocaleDateString()}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          Valid Until: {new Date(estimate.validUntil).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <p className="text-sm text-muted-foreground mb-1">Amount</p>
                      <p className="text-2xl font-bold">${estimate.amount.toLocaleString()}</p>
                    </div>
                    {estimate.status === "accepted" && (
                      <Button variant="outline" size="sm" data-testid={`button-convert-${estimate.id}`}>
                        Convert to Invoice
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
