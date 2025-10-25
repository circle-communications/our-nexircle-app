import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Search, DollarSign } from "lucide-react";
import { Link } from "wouter";
import { useState } from "react";
import EmptyState from "@/components/EmptyState";

export default function Expenses() {
  //todo: remove mock functionality
  const [searchQuery, setSearchQuery] = useState("");

  const expenses = [
    {
      id: "EXP-001",
      category: "Software",
      vendor: "Adobe Inc",
      amount: 79.99,
      date: "2024-01-15",
      description: "Creative Cloud subscription",
    },
    {
      id: "EXP-002",
      category: "Office Supplies",
      vendor: "Office Depot",
      amount: 156.50,
      date: "2024-01-18",
      description: "Printer paper and ink cartridges",
    },
    {
      id: "EXP-003",
      category: "Marketing",
      vendor: "Google Ads",
      amount: 500,
      date: "2024-01-20",
      description: "January advertising campaign",
    },
  ];

  const filteredExpenses = expenses.filter((expense) =>
    expense.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
    expense.vendor.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold mb-2">Expenses</h1>
          <p className="text-muted-foreground">Track your business expenses</p>
        </div>
        <Link href="/expenses/new">
          <Button data-testid="button-record-expense">
            <Plus className="w-4 h-4 mr-2" />
            Record Expense
          </Button>
        </Link>
      </div>

      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <Input
            placeholder="Search expenses..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
            data-testid="input-search-expenses"
          />
        </div>
      </div>

      {filteredExpenses.length === 0 ? (
        <EmptyState
          icon={DollarSign}
          title="No expenses recorded"
          description="Start tracking your business expenses for better financial management."
          actionLabel="Record Expense"
          onAction={() => console.log("Record expense")}
        />
      ) : (
        <div className="space-y-3">
          {filteredExpenses.map((expense) => (
            <Card key={expense.id} className="hover-elevate active-elevate-2" data-testid={`card-expense-${expense.id}`}>
              <CardContent className="p-6">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                  <div className="flex items-start gap-4 flex-1">
                    <div className="flex items-center justify-center w-12 h-12 rounded-lg bg-destructive/10 text-destructive">
                      <DollarSign className="w-6 h-6" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-1 flex-wrap">
                        <h3 className="font-semibold">{expense.id}</h3>
                        <span className="px-3 py-1 rounded-full text-xs font-medium bg-muted">
                          {expense.category}
                        </span>
                      </div>
                      <p className="text-sm text-muted-foreground mb-2">{expense.vendor}</p>
                      <p className="text-sm text-muted-foreground">{expense.description}</p>
                      <div className="flex items-center gap-4 mt-2">
                        <span className="text-xs text-muted-foreground">
                          {new Date(expense.date).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-muted-foreground mb-1">Amount</p>
                    <p className="text-2xl font-bold text-destructive">
                      -${expense.amount.toLocaleString()}
                    </p>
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
