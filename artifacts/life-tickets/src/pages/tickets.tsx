import { useState } from "react";
import { Link } from "wouter";
import { useListTickets, useCreateTicket, getListTicketsQueryKey, TicketInputCategory, TicketInputPriority, TicketInputStatus } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { Plus, Search, FilterX } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";

const createTicketSchema = z.object({
  title: z.string().min(1, "Title is required"),
  category: z.nativeEnum(TicketInputCategory),
  priority: z.nativeEnum(TicketInputPriority),
  status: z.nativeEnum(TicketInputStatus),
});

export default function Tickets() {
  const [statusFilter, setStatusFilter] = useState<string>();
  const [priorityFilter, setPriorityFilter] = useState<string>();
  const [categoryFilter, setCategoryFilter] = useState<string>();
  const [searchQuery, setSearchQuery] = useState("");

  const { data: tickets, isLoading } = useListTickets({
    status: statusFilter === "all" ? undefined : statusFilter,
    priority: priorityFilter === "all" ? undefined : priorityFilter,
    category: categoryFilter === "all" ? undefined : categoryFilter,
  });

  const filteredTickets = tickets?.filter(t => 
    !searchQuery || t.title.toLowerCase().includes(searchQuery.toLowerCase()) || t.ticketId.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-serif font-bold text-foreground">All Tickets</h1>
          <p className="text-muted-foreground mt-1 text-lg">Manage your life tasks.</p>
        </div>
        <CreateTicketDialog />
      </div>

      <div className="flex flex-col sm:flex-row gap-3 bg-card p-3 rounded-lg border border-border/50 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input 
            placeholder="Search tickets..." 
            className="pl-9 bg-background"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-[130px] bg-background">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="To Do">To Do</SelectItem>
            <SelectItem value="In Progress">In Progress</SelectItem>
            <SelectItem value="Done">Done</SelectItem>
          </SelectContent>
        </Select>
        <Select value={priorityFilter} onValueChange={setPriorityFilter}>
          <SelectTrigger className="w-full sm:w-[130px] bg-background">
            <SelectValue placeholder="Priority" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Priority</SelectItem>
            <SelectItem value="High">High</SelectItem>
            <SelectItem value="Medium">Medium</SelectItem>
            <SelectItem value="Low">Low</SelectItem>
          </SelectContent>
        </Select>
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-full sm:w-[130px] bg-background">
            <SelectValue placeholder="Category" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Category</SelectItem>
            {Object.values(TicketInputCategory).map(c => (
              <SelectItem key={c} value={c}>{c}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {(statusFilter || priorityFilter || categoryFilter || searchQuery) && (
          <Button variant="ghost" size="icon" onClick={() => { setStatusFilter(undefined); setPriorityFilter(undefined); setCategoryFilter(undefined); setSearchQuery(""); }}>
            <FilterX className="h-4 w-4" />
          </Button>
        )}
      </div>

      <div className="bg-card border border-border/50 rounded-xl overflow-hidden shadow-sm">
        {isLoading ? (
          <div className="p-4 space-y-4">
            {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-16 w-full" />)}
          </div>
        ) : filteredTickets?.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-muted mb-4">
              <Search className="h-6 w-6 text-muted-foreground/60" />
            </div>
            <p>No tickets found matching your criteria.</p>
          </div>
        ) : (
          <div className="divide-y divide-border/40">
            {filteredTickets?.map(ticket => (
              <Link key={ticket.id} href={`/tickets/${ticket.id}`} className="block hover:bg-muted/50 transition-colors p-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <div className="flex-shrink-0 mt-1">
                      {ticket.status === 'Done' ? (
                        <div className="w-4 h-4 rounded-full border-2 border-primary bg-primary" />
                      ) : ticket.status === 'In Progress' ? (
                        <div className="w-4 h-4 rounded-full border-2 border-amber-500 bg-amber-500/20" />
                      ) : (
                        <div className="w-4 h-4 rounded-full border-2 border-muted-foreground/30" />
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <span className="text-xs font-mono font-medium text-muted-foreground bg-muted px-1.5 py-0.5 rounded">{ticket.ticketId}</span>
                        <h3 className={`font-medium ${ticket.status === 'Done' ? 'text-muted-foreground line-through' : 'text-foreground'}`}>
                          {ticket.title}
                        </h3>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 sm:ml-auto text-sm pl-8 sm:pl-0">
                    <Badge variant="secondary" className="bg-secondary/50 font-normal">{ticket.category}</Badge>
                    {ticket.priority === 'High' && <Badge variant="destructive" className="font-normal">High</Badge>}
                    {ticket.priority === 'Medium' && <Badge variant="outline" className="text-amber-600 border-amber-200 bg-amber-50 font-normal dark:bg-amber-950 dark:border-amber-900">Medium</Badge>}
                    {ticket.priority === 'Low' && <Badge variant="outline" className="font-normal text-muted-foreground">Low</Badge>}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function CreateTicketDialog() {
  const [open, setOpen] = useState(false);
  const createTicket = useCreateTicket();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const form = useForm({
    resolver: zodResolver(createTicketSchema),
    defaultValues: {
      title: "",
      category: "Home" as TicketInputCategory,
      priority: "Medium" as TicketInputPriority,
      status: "To Do" as TicketInputStatus,
    }
  });

  const onSubmit = (data: any) => {
    createTicket.mutate({ data }, {
      onSuccess: () => {
        toast({ title: "Ticket created" });
        queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() });
        setOpen(false);
        form.reset();
      },
      onError: () => {
        toast({ title: "Failed to create ticket", variant: "destructive" });
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2">
          <Plus className="h-4 w-4" /> New Ticket
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="font-serif">Create New Ticket</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Title</FormLabel>
                  <FormControl>
                    <Input placeholder="What needs to be done?" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="category"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Category</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {Object.values(TicketInputCategory).map(c => (
                          <SelectItem key={c} value={c}>{c}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="priority"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Priority</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {Object.values(TicketInputPriority).map(p => (
                          <SelectItem key={p} value={p}>{p}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <div className="pt-4 flex justify-end">
              <Button type="submit" disabled={createTicket.isPending}>
                {createTicket.isPending ? "Creating..." : "Create Ticket"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
