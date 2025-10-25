import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Search, Receipt, Loader2 } from "lucide-react";
import { Link } from "wouter";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Estimate, Client } from "@shared/schema";
import StatusBadge from "@/components/StatusBadge";
import EmptyState from "@/components/EmptyState";

export default function Estimates() {
  const [searchQuery, setSearchQuery] = useState("");

  const { data: estimates = [], isLoading: loadingEstimates } = useQuery<Estimate[]>({
    queryKey: ["/api/estimates"],
  });

  const { data: clients = [], isLoading: loadingClients } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
  });

  const isLoading = loadingEstimates || loadingClients;

  const enrichedEstimates = estimates.map(estimate => {
    const client = clients.find(c => c.id === estimate.clientId);
    return {
      ...estimate,
      clientName: client?.name || "Unknown Client",
    };
  });

  const filteredEstimates = enrichedEstimates.filter((estimate) =>
    estimate.estimateNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
    estimate.clientName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[500px]">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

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
          onAction={() => window.location.href = "/estimates/new"}
        />
      ) : (
        <div className="space-y-3">
          {filteredEstimates.map((estimate) => (
            <Card key={estimate.id} className="hover-elevate active-elevate-2" data-testid={`card-estimate-${estimate.estimateNumber}`}>
              <CardContent className="p-6">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                  <div className="flex items-start gap-4 flex-1">
                    <div className="flex items-center justify-center w-12 h-12 rounded-lg bg-primary/10 text-primary">
                      <Receipt className="w-6 h-6" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-1 flex-wrap">
                        <Link href={`/estimates/${estimate.id}`}>
                          <h3 className="font-semibold hover:text-primary" data-testid={`text-estimate-number-${estimate.estimateNumber}`}>{estimate.estimateNumber}</h3>
                        </Link>
                        <StatusBadge status={estimate.status} type="estimate" />
                      </div>
                      <p className="text-sm text-muted-foreground mb-2" data-testid={`text-client-name-${estimate.estimateNumber}`}>{estimate.clientName}</p>
                      <div className="flex items-center gap-4 flex-wrap">
                        <span className="text-xs text-muted-foreground">
                          Created: {new Date(estimate.estimateDate).toLocaleDateString()}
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
                      <p className="text-2xl font-bold" data-testid={`text-amount-${estimate.estimateNumber}`}>${parseFloat(estimate.total).toLocaleString()}</p>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="default" size="sm" data-testid={`button-convert-${estimate.estimateNumber}`}>
                        Convert to Invoice
                      </Button>
                    </div>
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
