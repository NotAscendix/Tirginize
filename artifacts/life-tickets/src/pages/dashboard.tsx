import { useGetTicketsSummary, useGetTicketSuggestions } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import { Ticket as TicketIcon, AlertCircle, CheckCircle2, ListTodo, ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export default function Dashboard() {
  const { data: summary, isLoading: isSummaryLoading } = useGetTicketsSummary();
  const { data: suggestions, isLoading: isSuggestionsLoading } = useGetTicketSuggestions();

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h1 className="text-3xl font-serif font-bold text-foreground">Overview</h1>
        <p className="text-muted-foreground mt-1 text-lg">Your life command center.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <SummaryCard 
          title="Total Open" 
          value={summary?.total} 
          isLoading={isSummaryLoading} 
          icon={ListTodo} 
          className="bg-primary/5 border-primary/20"
        />
        <SummaryCard 
          title="Overdue" 
          value={summary?.overdue} 
          isLoading={isSummaryLoading} 
          icon={AlertCircle} 
          className={summary?.overdue && summary.overdue > 0 ? "bg-destructive/5 border-destructive/20 text-destructive" : ""}
        />
        <SummaryCard 
          title="High Priority" 
          value={summary?.byPriority?.High || 0} 
          isLoading={isSummaryLoading} 
          icon={TicketIcon} 
        />
        <SummaryCard 
          title="Done" 
          value={summary?.byStatus?.Done || 0} 
          isLoading={isSummaryLoading} 
          icon={CheckCircle2} 
        />
      </div>

      <div className="space-y-4">
        <h2 className="text-xl font-serif font-semibold">Tackle Next</h2>
        {isSuggestionsLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map(i => <Skeleton key={i} className="h-24 w-full rounded-xl" />)}
          </div>
        ) : suggestions && suggestions.length > 0 ? (
          <div className="grid gap-3">
            {suggestions.map(ticket => (
              <Link key={ticket.id} href={`/tickets/${ticket.id}`} className="block ticket-hover">
                <Card className="border-border/50">
                  <CardContent className="p-4 flex items-center justify-between">
                    <div className="flex items-start gap-4">
                      <div className="flex-shrink-0 mt-1">
                        {ticket.priority === 'High' ? (
                          <div className="w-3 h-3 rounded-full bg-destructive" />
                        ) : ticket.priority === 'Medium' ? (
                          <div className="w-3 h-3 rounded-full bg-amber-500" />
                        ) : (
                          <div className="w-3 h-3 rounded-full bg-muted-foreground" />
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-xs font-mono text-muted-foreground">{ticket.ticketId}</span>
                          <Badge variant="outline" className="text-xs">{ticket.category}</Badge>
                        </div>
                        <h3 className="font-medium text-foreground">{ticket.title}</h3>
                        {ticket.dueDate && (
                          <p className="text-sm text-muted-foreground mt-1">Due: {new Date(ticket.dueDate).toLocaleDateString()}</p>
                        )}
                      </div>
                    </div>
                    <ArrowRight className="h-5 w-5 text-muted-foreground" />
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        ) : (
          <Card className="bg-muted/30 border-dashed">
            <CardContent className="p-8 text-center text-muted-foreground">
              <CheckCircle2 className="h-10 w-10 mx-auto mb-3 text-primary/40" />
              <p>You're all caught up! No high priority or overdue tasks.</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

function SummaryCard({ title, value, isLoading, icon: Icon, className = "" }: { title: string, value?: number, isLoading: boolean, icon: any, className?: string }) {
  return (
    <Card className={`overflow-hidden ${className}`}>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground opacity-70" />
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-8 w-16" />
        ) : (
          <div className="text-3xl font-bold font-serif">{value !== undefined ? value : "-"}</div>
        )}
      </CardContent>
    </Card>
  );
}
