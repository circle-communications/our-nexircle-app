import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Search, Package } from "lucide-react";
import { Link } from "wouter";
import { useState } from "react";
import EmptyState from "@/components/EmptyState";
import { useQuery } from "@tanstack/react-query";
import type { Item } from "@shared/schema";

export default function Items() {
  const [searchQuery, setSearchQuery] = useState("");

  const { data: items = [], isLoading } = useQuery<Item[]>({
    queryKey: ["/api/items"],
  });

  const filteredItems = items.filter((item) =>
    item.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold mb-2">Items</h1>
            <p className="text-muted-foreground">Manage your products and services catalog</p>
          </div>
        </div>
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardContent className="p-4">
                <div className="h-16 bg-muted animate-pulse rounded" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold mb-2">Items</h1>
          <p className="text-muted-foreground">Manage your products and services catalog</p>
        </div>
        <Link href="/items/new">
          <Button data-testid="button-create-item">
            <Plus className="w-4 h-4 mr-2" />
            Add Item
          </Button>
        </Link>
      </div>

      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <Input
            placeholder="Search items..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
            data-testid="input-search-items"
          />
        </div>
      </div>

      {filteredItems.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No items found"
          description="Create your first product or service item to use in invoices and estimates."
          actionLabel="Add Item"
          onAction={() => console.log("Add item")}
        />
      ) : (
        <div className="space-y-3">
          {filteredItems.map((item) => (
            <Link key={item.id} href={`/items/${item.id}`}>
              <Card className="hover-elevate active-elevate-2 cursor-pointer" data-testid={`card-item-${item.id}`}>
                <CardContent className="p-6">
                  <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                    <div className="flex items-start gap-4">
                      <div className="flex items-center justify-center w-12 h-12 rounded-lg bg-primary/10 text-primary">
                        <Package className="w-6 h-6" />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-1">
                          <h3 className="font-semibold">{item.name}</h3>
                          <span className="px-2 py-1 rounded-md bg-muted text-xs font-medium">
                            {item.sku}
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground">{item.description}</p>
                        <div className="flex items-center gap-4 mt-2">
                          <span className="text-xs text-muted-foreground">
                            Category: {item.category}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            Tax: {item.taxRate}%
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm text-muted-foreground mb-1">Unit Price</p>
                      <p className="text-2xl font-bold">${parseFloat(item.unitCost).toLocaleString()}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
