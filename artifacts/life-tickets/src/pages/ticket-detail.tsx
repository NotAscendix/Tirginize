import { useParams, useLocation } from "wouter";
import { useGetTicket, useUpdateTicket, useDeleteTicket, getGetTicketQueryKey, getListTicketsQueryKey, TicketUpdateCategory, TicketUpdatePriority, TicketUpdateStatus } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Trash2, CalendarIcon, Save } from "lucide-react";
import { useEffect, useState, useRef } from "react";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";

export default function TicketDetail() {
  const { id } = useParams<{ id: string }>();
  const ticketId = parseInt(id || "0", 10);
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: ticket, isLoading } = useGetTicket(ticketId, {
    query: { enabled: !!ticketId, queryKey: getGetTicketQueryKey(ticketId) }
  });
  const updateTicket = useUpdateTicket();
  const deleteTicket = useDeleteTicket();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState<TicketUpdateStatus>();
  const [priority, setPriority] = useState<TicketUpdatePriority>();
  const [category, setCategory] = useState<TicketUpdateCategory>();
  
  const initializedId = useRef<number | null>(null);

  useEffect(() => {
    if (ticket && initializedId.current !== ticket.id) {
      initializedId.current = ticket.id;
      setTitle(ticket.title);
      setDescription(ticket.description || "");
      setNotes(ticket.notes || "");
      setStatus(ticket.status as TicketUpdateStatus);
      setPriority(ticket.priority as TicketUpdatePriority);
      setCategory(ticket.category as TicketUpdateCategory);
    }
  }, [ticket]);

  const handleSave = () => {
    updateTicket.mutate({
      id: ticketId,
      data: {
        title,
        description: description || null,
        notes: notes || null,
        status,
        priority,
        category,
      }
    }, {
      onSuccess: () => {
        toast({ title: "Saved successfully" });
        queryClient.invalidateQueries({ queryKey: getGetTicketQueryKey(ticketId) });
        queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() });
      },
      onError: () => toast({ title: "Failed to save", variant: "destructive" })
    });
  };

  const handleDelete = () => {
    if (confirm("Are you sure you want to delete this ticket?")) {
      deleteTicket.mutate({ id: ticketId }, {
        onSuccess: () => {
          toast({ title: "Ticket deleted" });
          queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() });
          setLocation("/tickets");
        }
      });
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-32" />
        <Skeleton className="h-12 w-2/3" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 space-y-4">
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
          <div className="space-y-4">
            <Skeleton className="h-64 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (!ticket) return <div className="p-8 text-center text-muted-foreground">Ticket not found</div>;

  const isDirty = 
    title !== ticket.title || 
    description !== (ticket.description || "") || 
    notes !== (ticket.notes || "") || 
    status !== ticket.status || 
    priority !== ticket.priority || 
    category !== ticket.category;

  return (
    <div className="space-y-6 animate-in slide-in-from-right-4 duration-300">
      <div className="flex items-center justify-between">
        <Button variant="ghost" onClick={() => setLocation("/tickets")} className="gap-2 -ml-3 text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back to List
        </Button>
        <div className="flex gap-2">
          <Button variant="outline" size="icon" onClick={handleDelete} className="text-destructive hover:bg-destructive/10 hover:text-destructive border-destructive/20">
            <Trash2 className="h-4 w-4" />
          </Button>
          <Button onClick={handleSave} disabled={!isDirty || updateTicket.isPending} className="gap-2">
            <Save className="h-4 w-4" /> {updateTicket.isPending ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <span className="text-sm font-mono font-medium text-primary bg-primary/10 px-2 py-1 rounded">
          {ticket.ticketId}
        </span>
        <Input 
          value={title} 
          onChange={e => setTitle(e.target.value)}
          className="text-2xl font-serif font-bold h-auto py-2 border-transparent bg-transparent hover:border-border focus:bg-background focus:border-ring shadow-none px-2 -ml-2"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardContent className="p-4 space-y-2">
              <Label className="text-muted-foreground font-serif">Description</Label>
              <Textarea 
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="Add more details about this task..."
                className="min-h-[150px] resize-y border-transparent bg-muted/30 hover:border-border focus:bg-background focus:border-ring transition-colors"
              />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 space-y-2">
              <Label className="text-muted-foreground font-serif">Notes / Scratchpad</Label>
              <Textarea 
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="Jot down thoughts, links, or progress here..."
                className="min-h-[150px] resize-y border-transparent bg-muted/30 hover:border-border focus:bg-background focus:border-ring transition-colors font-mono text-sm"
              />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardContent className="p-5 space-y-5">
              <div className="space-y-2">
                <Label className="text-xs uppercase tracking-wider text-muted-foreground">Status</Label>
                <Select value={status} onValueChange={(v: any) => setStatus(v)}>
                  <SelectTrigger className={
                    status === 'Done' ? 'border-primary text-primary bg-primary/5' : 
                    status === 'In Progress' ? 'border-amber-500 text-amber-700 bg-amber-50 dark:bg-amber-950 dark:text-amber-400' : ''
                  }>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.values(TicketUpdateStatus).map(s => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label className="text-xs uppercase tracking-wider text-muted-foreground">Priority</Label>
                <Select value={priority} onValueChange={(v: any) => setPriority(v)}>
                  <SelectTrigger className={
                    priority === 'High' ? 'border-destructive text-destructive bg-destructive/5' : ''
                  }>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.values(TicketUpdatePriority).map(p => (
                      <SelectItem key={p} value={p}>{p}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label className="text-xs uppercase tracking-wider text-muted-foreground">Category</Label>
                <Select value={category} onValueChange={(v: any) => setCategory(v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.values(TicketUpdateCategory).map(c => (
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="pt-4 border-t border-border/50 space-y-2">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Created</span>
                  <span>{new Date(ticket.createdAt).toLocaleDateString()}</span>
                </div>
                {ticket.updatedAt && (
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Updated</span>
                    <span>{new Date(ticket.updatedAt).toLocaleDateString()}</span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
