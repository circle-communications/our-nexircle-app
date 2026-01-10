import { useEffect, useState } from "react";
import { useLocation, Link } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { ArrowLeft, MessageSquare, Plus, Send, Loader2, Clock, CheckCircle, AlertCircle } from "lucide-react";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";

interface SupportTicket {
  id: string;
  ticketNumber: string;
  subject: string;
  description: string;
  status: string;
  priority: string;
  category: string | null;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
}

interface TicketMessage {
  id: string;
  senderType: string;
  senderName: string;
  message: string;
  createdAt: string;
}

interface TicketDetail extends SupportTicket {
  messages: TicketMessage[];
}

export default function PortalSupport() {
  const [, setLocation] = useLocation();
  const [clientId, setClientId] = useState<string | null>(null);
  const [clientName, setClientName] = useState<string | null>(null);
  const { toast } = useToast();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<string | null>(null);
  const [newMessage, setNewMessage] = useState("");
  const [newTicket, setNewTicket] = useState({
    subject: "",
    description: "",
    category: "general",
  });

  useEffect(() => {
    const storedClientId = sessionStorage.getItem("portalClientId");
    const storedClientName = sessionStorage.getItem("portalClientName");
    
    if (!storedClientId) {
      setLocation("/client-portal/login");
      return;
    }

    setClientId(storedClientId);
    setClientName(storedClientName);
  }, [setLocation]);

  const { data: tickets, isLoading } = useQuery<SupportTicket[]>({
    queryKey: ["/api/portal/support-tickets"],
    enabled: !!clientId,
    retry: false,
  });

  const { data: ticketDetail, isLoading: isLoadingDetail } = useQuery<TicketDetail>({
    queryKey: ["/api/portal/support-tickets", selectedTicket],
    enabled: !!clientId && !!selectedTicket,
    retry: false,
    refetchInterval: selectedTicket ? 10000 : false,
  });

  const createMutation = useMutation({
    mutationFn: async (data: typeof newTicket) => {
      const res = await fetch("/api/portal/support-tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to create ticket");
      return res.json();
    },
    onSuccess: (data) => {
      toast({ title: "Ticket Created", description: `Ticket #${data.ticket.ticketNumber} has been created.` });
      setIsCreateOpen(false);
      setNewTicket({ subject: "", description: "", category: "general" });
      queryClient.invalidateQueries({ queryKey: ["/api/portal/support-tickets"] });
      setSelectedTicket(data.ticket.id);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create ticket", variant: "destructive" });
    },
  });

  const replyMutation = useMutation({
    mutationFn: async (message: string) => {
      const res = await fetch(`/api/portal/support-tickets/${selectedTicket}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ message }),
      });
      if (!res.ok) throw new Error("Failed to send message");
      return res.json();
    },
    onSuccess: () => {
      setNewMessage("");
      queryClient.invalidateQueries({ queryKey: ["/api/portal/support-tickets", selectedTicket] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to send message", variant: "destructive" });
    },
  });

  const getStatusBadge = (status: string) => {
    const config: Record<string, { variant: "default" | "secondary" | "destructive" | "outline"; label: string }> = {
      open: { variant: "default", label: "Open" },
      in_progress: { variant: "secondary", label: "In Progress" },
      waiting_customer: { variant: "outline", label: "Awaiting Response" },
      resolved: { variant: "outline", label: "Resolved" },
      closed: { variant: "secondary", label: "Closed" },
    };
    const { variant, label } = config[status] || { variant: "default", label: status };
    return <Badge variant={variant}>{label}</Badge>;
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "open":
      case "in_progress":
        return <Clock className="h-4 w-4 text-blue-500" />;
      case "resolved":
      case "closed":
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case "waiting_customer":
        return <AlertCircle className="h-4 w-4 text-orange-500" />;
      default:
        return <MessageSquare className="h-4 w-4" />;
    }
  };

  const handleCreateTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTicket.subject.trim() || !newTicket.description.trim()) {
      toast({ title: "Error", description: "Please fill in all required fields", variant: "destructive" });
      return;
    }
    createMutation.mutate(newTicket);
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim()) return;
    replyMutation.mutate(newMessage);
  };

  if (!clientId || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto" />
          <p className="mt-4 text-muted-foreground">Loading support tickets...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
      <div className="max-w-7xl mx-auto p-6">
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link href="/client-portal/dashboard">
              <Button variant="ghost" size="sm" data-testid="button-back">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Dashboard
              </Button>
            </Link>
          </div>
          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <DialogTrigger asChild>
              <Button data-testid="button-new-ticket">
                <Plus className="w-4 h-4 mr-2" />
                New Ticket
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px]">
              <DialogHeader>
                <DialogTitle>Create Support Ticket</DialogTitle>
                <DialogDescription>
                  Describe your issue and we'll get back to you as soon as possible.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleCreateTicket}>
                <div className="grid gap-4 py-4">
                  <div className="grid gap-2">
                    <Label htmlFor="category">Category</Label>
                    <Select value={newTicket.category} onValueChange={(v) => setNewTicket({ ...newTicket, category: v })}>
                      <SelectTrigger data-testid="select-category">
                        <SelectValue placeholder="Select category" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="general">General Inquiry</SelectItem>
                        <SelectItem value="billing">Billing Question</SelectItem>
                        <SelectItem value="invoice">Invoice Issue</SelectItem>
                        <SelectItem value="technical">Technical Support</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="subject">Subject *</Label>
                    <Input
                      id="subject"
                      value={newTicket.subject}
                      onChange={(e) => setNewTicket({ ...newTicket, subject: e.target.value })}
                      placeholder="Brief description of your issue"
                      data-testid="input-subject"
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="description">Description *</Label>
                    <Textarea
                      id="description"
                      value={newTicket.description}
                      onChange={(e) => setNewTicket({ ...newTicket, description: e.target.value })}
                      placeholder="Please provide details about your issue..."
                      rows={4}
                      data-testid="input-description"
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={createMutation.isPending} data-testid="button-submit-ticket">
                    {createMutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                    Create Ticket
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-1">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MessageSquare className="h-5 w-5" />
                Your Tickets
              </CardTitle>
              <CardDescription>
                {tickets?.length || 0} ticket{(tickets?.length || 0) !== 1 ? "s" : ""}
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <ScrollArea className="h-[500px]">
                {!tickets || tickets.length === 0 ? (
                  <div className="text-center py-12 px-4">
                    <MessageSquare className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <p className="text-muted-foreground">No support tickets yet</p>
                    <p className="text-sm text-muted-foreground mt-1">Create a new ticket to get help</p>
                  </div>
                ) : (
                  <div className="divide-y">
                    {tickets.map((ticket) => (
                      <button
                        key={ticket.id}
                        onClick={() => setSelectedTicket(ticket.id)}
                        className={`w-full text-left p-4 hover:bg-muted/50 transition-colors ${
                          selectedTicket === ticket.id ? "bg-muted" : ""
                        }`}
                        data-testid={`ticket-${ticket.id}`}
                      >
                        <div className="flex items-start gap-3">
                          {getStatusIcon(ticket.status)}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-xs text-muted-foreground">#{ticket.ticketNumber}</span>
                              {getStatusBadge(ticket.status)}
                            </div>
                            <p className="font-medium text-sm truncate">{ticket.subject}</p>
                            <p className="text-xs text-muted-foreground mt-1">
                              {format(new Date(ticket.createdAt), "MMM dd, yyyy")}
                              {ticket.messageCount > 0 && ` • ${ticket.messageCount} message${ticket.messageCount > 1 ? "s" : ""}`}
                            </p>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            {!selectedTicket ? (
              <div className="flex flex-col items-center justify-center h-[580px] text-center p-6">
                <MessageSquare className="h-16 w-16 text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium mb-2">Select a ticket</h3>
                <p className="text-muted-foreground max-w-sm">
                  Choose a ticket from the list to view details and messages, or create a new one.
                </p>
              </div>
            ) : isLoadingDetail ? (
              <div className="flex items-center justify-center h-[580px]">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : ticketDetail ? (
              <>
                <CardHeader className="border-b">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-sm text-muted-foreground">#{ticketDetail.ticketNumber}</span>
                        {getStatusBadge(ticketDetail.status)}
                      </div>
                      <CardTitle>{ticketDetail.subject}</CardTitle>
                      <CardDescription className="mt-1">
                        Created {format(new Date(ticketDetail.createdAt), "MMMM dd, yyyy 'at' h:mm a")}
                        {ticketDetail.category && ` • ${ticketDetail.category}`}
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-0 flex flex-col h-[480px]">
                  <ScrollArea className="flex-1 p-4">
                    <div className="space-y-4">
                      <div className="bg-muted/50 rounded-lg p-4">
                        <p className="text-sm font-medium mb-1">Original Message</p>
                        <p className="text-sm text-muted-foreground whitespace-pre-wrap">{ticketDetail.description}</p>
                      </div>
                      
                      {ticketDetail.messages.length > 0 && (
                        <>
                          <Separator />
                          {ticketDetail.messages.map((msg) => (
                            <div
                              key={msg.id}
                              className={`rounded-lg p-4 ${
                                msg.senderType === "client"
                                  ? "bg-primary/10 ml-8"
                                  : "bg-muted/50 mr-8"
                              }`}
                            >
                              <div className="flex items-center gap-2 mb-2">
                                <span className="text-sm font-medium">{msg.senderName}</span>
                                <span className="text-xs text-muted-foreground">
                                  {format(new Date(msg.createdAt), "MMM dd 'at' h:mm a")}
                                </span>
                              </div>
                              <p className="text-sm whitespace-pre-wrap">{msg.message}</p>
                            </div>
                          ))}
                        </>
                      )}
                    </div>
                  </ScrollArea>
                  
                  {ticketDetail.status !== "closed" && ticketDetail.status !== "resolved" && (
                    <form onSubmit={handleSendMessage} className="border-t p-4">
                      <div className="flex gap-2">
                        <Textarea
                          value={newMessage}
                          onChange={(e) => setNewMessage(e.target.value)}
                          placeholder="Type your reply..."
                          rows={2}
                          className="flex-1"
                          data-testid="input-reply"
                        />
                        <Button
                          type="submit"
                          disabled={replyMutation.isPending || !newMessage.trim()}
                          data-testid="button-send-reply"
                        >
                          {replyMutation.isPending ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Send className="w-4 h-4" />
                          )}
                        </Button>
                      </div>
                    </form>
                  )}
                </CardContent>
              </>
            ) : null}
          </Card>
        </div>
      </div>
    </div>
  );
}
