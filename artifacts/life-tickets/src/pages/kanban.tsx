import { useState, useEffect } from "react";
import {
  useListTickets,
  useCreateTicket,
  useUpdateTicket,
  useDeleteTicket,
  useGetTicket,
  getListTicketsQueryKey,
  getGetTicketQueryKey,
  TicketInputCategory,
  TicketInputPriority,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, ChevronRight, ChevronLeft, Trash2, ChevronDown, ChevronUp, Save, CalendarDays, Tag, AlertTriangle } from "lucide-react";

type Status = "To Do" | "In Progress" | "Done";

const PRIORITY_ORDER: Record<string, number> = { High: 0, Medium: 1, Low: 2 };

function sortTickets<T extends { priority: string; dueDate?: string | null }>(tickets: T[]): T[] {
  return [...tickets].sort((a, b) => {
    const pa = PRIORITY_ORDER[a.priority] ?? 2;
    const pb = PRIORITY_ORDER[b.priority] ?? 2;
    if (pa !== pb) return pa - pb;
    if (a.dueDate && b.dueDate) return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
    if (a.dueDate) return -1;
    if (b.dueDate) return 1;
    return 0;
  });
}

const COLUMNS: { id: Status; label: string; color: string; headerBg: string }[] = [
  { id: "To Do",       label: "TO DO",        color: "bg-slate-400",   headerBg: "bg-slate-50 dark:bg-slate-900/40" },
  { id: "In Progress", label: "IN PROGRESS",  color: "bg-amber-400",   headerBg: "bg-amber-50 dark:bg-amber-900/20" },
  { id: "Done",        label: "DONE",         color: "bg-emerald-400", headerBg: "bg-emerald-50 dark:bg-emerald-900/20" },
];

const createTicketSchema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().optional(),
  category: z.nativeEnum(TicketInputCategory),
  priority: z.nativeEnum(TicketInputPriority),
  dueDate: z.string().optional(),
  notes: z.string().optional(),
});

type CreateTicketForm = z.infer<typeof createTicketSchema>;

export default function Kanban() {
  const { data: tickets, isLoading } = useListTickets();
  const updateTicket = useUpdateTicket();
  const deleteTicket = useDeleteTicket();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [selectedTicketId, setSelectedTicketId] = useState<number | null>(null);
  const [expandedColumns, setExpandedColumns] = useState<Record<Status, boolean>>({
    "To Do": false,
    "In Progress": false,
    "Done": false,
  });

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() });

  const moveTicket = (id: number, newStatus: Status) => {
    updateTicket.mutate(
      { id, data: { status: newStatus } },
      {
        onSuccess: () => {
          invalidate();
          toast({ title: `Moved to ${newStatus}` });
        },
      }
    );
  };

  const clearDone = () => {
    const done = tickets?.filter((t) => t.status === "Done") ?? [];
    Promise.all(done.map((t) => deleteTicket.mutateAsync({ id: t.id }))).then(() => {
      invalidate();
      toast({ title: `Cleared ${done.length} done ticket${done.length !== 1 ? "s" : ""}` });
    });
  };

  const toggleExpand = (colId: Status) =>
    setExpandedColumns((prev) => ({ ...prev, [colId]: !prev[colId] }));

  if (isLoading) {
    return (
      <div className="grid grid-cols-3 gap-4 h-full">
        {COLUMNS.map((col) => (
          <div key={col.id} className="space-y-3">
            <Skeleton className="h-10 w-full rounded-lg" />
            {[1, 2, 3].map((i) => <Skeleton key={i} className="h-28 w-full rounded-xl" />)}
          </div>
        ))}
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-col h-full gap-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-serif font-bold text-foreground">Board</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              {tickets?.filter((t) => t.status !== "Done").length ?? 0} active &middot;{" "}
              {tickets?.filter((t) => t.status === "Done").length ?? 0} done
            </p>
          </div>
          <CreateTicketDialog onCreated={invalidate} />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 flex-1 min-h-0">
          {COLUMNS.map((col, colIdx) => {
            const colTickets = sortTickets((tickets ?? []).filter((t) => t.status === col.id));
            const isExpanded = expandedColumns[col.id];
            const visible = isExpanded ? colTickets : colTickets.slice(0, 3);
            const overflow = colTickets.length - 3;

            return (
              <div key={col.id} className="flex flex-col gap-2 min-h-0">
                <div
                  className={`flex items-center justify-between px-3 py-2 rounded-lg ${col.headerBg} border border-border/50`}
                  data-testid={`column-header-${col.id.replace(/\s/g, "-").toLowerCase()}`}
                >
                  <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${col.color}`} />
                    <span className="text-xs font-bold tracking-widest text-foreground/80 uppercase">
                      {col.label}
                    </span>
                    <span className="text-xs font-medium text-muted-foreground bg-background/60 px-1.5 py-0.5 rounded-full border border-border/40">
                      {colTickets.length}
                    </span>
                  </div>
                  {col.id === "Done" && colTickets.length > 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 text-xs text-muted-foreground hover:text-destructive px-2"
                      onClick={clearDone}
                      data-testid="button-clear-done"
                    >
                      <Trash2 className="h-3 w-3 mr-1" />
                      Clear
                    </Button>
                  )}
                </div>

                <div className="flex flex-col gap-2 flex-1 overflow-y-auto">
                  {visible.length === 0 ? (
                    <div className="flex items-center justify-center h-24 rounded-xl border border-dashed border-border/50 text-muted-foreground text-sm">
                      Empty
                    </div>
                  ) : (
                    visible.map((ticket) => (
                      <TicketCard
                        key={ticket.id}
                        ticket={ticket}
                        colIdx={colIdx}
                        onMove={moveTicket}
                        onOpen={setSelectedTicketId}
                      />
                    ))
                  )}

                  {overflow > 0 && !isExpanded && (
                    <button
                      className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 px-2 py-1 transition-colors"
                      onClick={() => toggleExpand(col.id)}
                      data-testid={`button-expand-${col.id.replace(/\s/g, "-").toLowerCase()}`}
                    >
                      <ChevronDown className="h-3 w-3" />
                      {overflow} more
                    </button>
                  )}
                  {isExpanded && overflow > 0 && (
                    <button
                      className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 px-2 py-1 transition-colors"
                      onClick={() => toggleExpand(col.id)}
                      data-testid={`button-collapse-${col.id.replace(/\s/g, "-").toLowerCase()}`}
                    >
                      <ChevronUp className="h-3 w-3" />
                      Show less
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <TicketSheet
        ticketId={selectedTicketId}
        onClose={() => setSelectedTicketId(null)}
        onUpdated={invalidate}
      />
    </>
  );
}

function TicketCard({
  ticket,
  colIdx,
  onMove,
  onOpen,
}: {
  ticket: { id: number; ticketId: string; title: string; priority: string; category: string; status: string; dueDate?: string | null };
  colIdx: number;
  onMove: (id: number, status: Status) => void;
  onOpen: (id: number) => void;
}) {
  const isOverdue =
    ticket.dueDate &&
    ticket.status !== "Done" &&
    new Date(ticket.dueDate) < new Date();

  const priorityDot =
    ticket.priority === "High"
      ? "bg-red-400"
      : ticket.priority === "Medium"
      ? "bg-amber-400"
      : "bg-slate-300";

  return (
    <div
      className="group bg-card border border-border/60 rounded-xl p-3 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 cursor-pointer"
      onClick={() => onOpen(ticket.id)}
      data-testid={`card-ticket-${ticket.id}`}
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className={`flex-shrink-0 w-2 h-2 rounded-full ${priorityDot}`} />
          <span className="text-[10px] font-mono font-semibold text-muted-foreground bg-muted px-1.5 py-0.5 rounded flex-shrink-0">
            {ticket.ticketId}
          </span>
        </div>
        <span className="text-[10px] text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity">
          click to edit
        </span>
      </div>

      <p className="text-sm font-medium text-foreground leading-snug mb-2 line-clamp-2">
        {ticket.title}
      </p>

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 flex-wrap">
          <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 font-normal border-border/50">
            {ticket.category}
          </Badge>
          {isOverdue && (
            <Badge variant="destructive" className="text-[10px] px-1.5 py-0 h-4 font-normal">
              Overdue
            </Badge>
          )}
          {ticket.dueDate && !isOverdue && (
            <span className="text-[10px] text-muted-foreground">
              {new Date(ticket.dueDate).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
          {colIdx > 0 && (
            <button
              className="p-0.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
              onClick={() => onMove(ticket.id, COLUMNS[colIdx - 1].id)}
              title={`Move to ${COLUMNS[colIdx - 1].label}`}
              data-testid={`button-move-left-${ticket.id}`}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
          )}
          {colIdx < COLUMNS.length - 1 && (
            <button
              className="p-0.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
              onClick={() => onMove(ticket.id, COLUMNS[colIdx + 1].id)}
              title={`Move to ${COLUMNS[colIdx + 1].label}`}
              data-testid={`button-move-right-${ticket.id}`}
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function TicketSheet({
  ticketId,
  onClose,
  onUpdated,
}: {
  ticketId: number | null;
  onClose: () => void;
  onUpdated: () => void;
}) {
  const { data: ticket, isLoading } = useGetTicket(ticketId ?? 0, {
    query: { enabled: ticketId !== null, queryKey: getGetTicketQueryKey(ticketId ?? 0) },
  });
  const updateTicket = useUpdateTicket();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [notes, setNotes] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (ticket) setNotes(ticket.notes ?? "");
  }, [ticket?.id, ticket?.notes]);

  const saveNotes = () => {
    if (!ticketId) return;
    updateTicket.mutate(
      { id: ticketId, data: { notes: notes || null } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetTicketQueryKey(ticketId) });
          onUpdated();
          setSaved(true);
          setTimeout(() => setSaved(false), 2000);
          toast({ title: "Notes saved" });
        },
        onError: () => toast({ title: "Failed to save notes", variant: "destructive" }),
      }
    );
  };

  const priorityColor =
    ticket?.priority === "High"
      ? "text-red-500"
      : ticket?.priority === "Medium"
      ? "text-amber-500"
      : "text-slate-400";

  const statusColor =
    ticket?.status === "Done"
      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
      : ticket?.status === "In Progress"
      ? "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"
      : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300";

  const isOverdue =
    ticket?.dueDate &&
    ticket.status !== "Done" &&
    new Date(ticket.dueDate) < new Date();

  return (
    <Sheet open={ticketId !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent className="w-full sm:max-w-md flex flex-col gap-0 p-0 overflow-y-auto">
        {isLoading || !ticket ? (
          <div className="p-6 space-y-4">
            <Skeleton className="h-6 w-24" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-32 w-full" />
          </div>
        ) : (
          <>
            <SheetHeader className="px-6 pt-8 pb-4 border-b border-border/50">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs font-mono font-semibold text-muted-foreground bg-muted px-2 py-1 rounded">
                  {ticket.ticketId}
                </span>
                <span className={`text-xs font-semibold px-2 py-1 rounded-full ${statusColor}`}>
                  {ticket.status}
                </span>
              </div>
              <SheetTitle className="font-serif text-xl leading-snug text-left pr-6">
                {ticket.title}
              </SheetTitle>
            </SheetHeader>

            <div className="px-6 py-4 space-y-5 flex-1">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="flex items-center gap-2">
                  <AlertTriangle className={`h-4 w-4 flex-shrink-0 ${priorityColor}`} />
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-0.5">Priority</p>
                    <p className={`font-semibold ${priorityColor}`}>{ticket.priority}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Tag className="h-4 w-4 flex-shrink-0 text-muted-foreground" />
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-0.5">Category</p>
                    <p className="font-medium text-foreground">{ticket.category}</p>
                  </div>
                </div>
                {ticket.dueDate && (
                  <div className="flex items-center gap-2 col-span-2">
                    <CalendarDays className={`h-4 w-4 flex-shrink-0 ${isOverdue ? "text-destructive" : "text-muted-foreground"}`} />
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-0.5">Due Date</p>
                      <p className={`font-medium ${isOverdue ? "text-destructive" : "text-foreground"}`}>
                        {new Date(ticket.dueDate).toLocaleDateString(undefined, { weekday: "short", month: "long", day: "numeric", year: "numeric" })}
                        {isOverdue && <span className="ml-2 text-xs font-normal">(overdue)</span>}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {ticket.description && (
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-1.5">Description</p>
                  <p className="text-sm text-foreground/80 leading-relaxed">{ticket.description}</p>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Notes</p>
                  <span className="text-[10px] text-muted-foreground">Click Save to keep changes</span>
                </div>
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Add notes, subtasks, or reminders..."
                  rows={6}
                  className="resize-none text-sm"
                  data-testid="input-sheet-notes"
                />
              </div>

              <Button
                onClick={saveNotes}
                disabled={updateTicket.isPending}
                className="w-full gap-2"
                variant={saved ? "outline" : "default"}
                data-testid="button-save-notes"
              >
                <Save className="h-4 w-4" />
                {updateTicket.isPending ? "Saving..." : saved ? "Saved!" : "Save Notes"}
              </Button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function CreateTicketDialog({ onCreated }: { onCreated: () => void }) {
  const [open, setOpen] = useState(false);
  const createTicket = useCreateTicket();
  const { toast } = useToast();

  const form = useForm<CreateTicketForm>({
    resolver: zodResolver(createTicketSchema),
    defaultValues: {
      title: "",
      description: "",
      category: TicketInputCategory.Home,
      priority: TicketInputPriority.Medium,
      dueDate: "",
      notes: "",
    },
  });

  const onSubmit = (data: CreateTicketForm) => {
    createTicket.mutate(
      {
        data: {
          ...data,
          status: "To Do",
          dueDate: data.dueDate || undefined,
          description: data.description || undefined,
          notes: data.notes || undefined,
        },
      },
      {
        onSuccess: () => {
          toast({ title: "Ticket created and placed in TO DO" });
          onCreated();
          setOpen(false);
          form.reset();
        },
        onError: () => {
          toast({ title: "Failed to create ticket", variant: "destructive" });
        },
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="gap-1.5" data-testid="button-new-ticket">
          <Plus className="h-4 w-4" />
          Add Ticket
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle className="font-serif">New Ticket</DialogTitle>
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
                    <Input placeholder="What needs to be done?" {...field} data-testid="input-ticket-title" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description <span className="text-muted-foreground font-normal">(optional)</span></FormLabel>
                  <FormControl>
                    <Textarea placeholder="Any extra context..." rows={2} {...field} data-testid="input-ticket-description" />
                  </FormControl>
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="category"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Category</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-ticket-category">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {Object.values(TicketInputCategory).map((c) => (
                          <SelectItem key={c} value={c}>{c}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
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
                        <SelectTrigger data-testid="select-ticket-priority">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {Object.values(TicketInputPriority).map((p) => (
                          <SelectItem key={p} value={p}>{p}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="dueDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Due Date <span className="text-muted-foreground font-normal">(optional)</span></FormLabel>
                  <FormControl>
                    <Input type="date" {...field} data-testid="input-ticket-due-date" />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Notes <span className="text-muted-foreground font-normal">(optional)</span></FormLabel>
                  <FormControl>
                    <Textarea placeholder="Subtasks, reminders..." rows={2} {...field} data-testid="input-ticket-notes" />
                  </FormControl>
                </FormItem>
              )}
            />
            <div className="pt-2 flex justify-end">
              <Button type="submit" disabled={createTicket.isPending} data-testid="button-submit-ticket">
                {createTicket.isPending ? "Adding..." : "Add to TO DO"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
