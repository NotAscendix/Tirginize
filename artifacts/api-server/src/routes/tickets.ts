import { Router, type IRouter } from "express";
import { eq, and, lt, sql } from "drizzle-orm";
import { db, ticketsTable, ticketCounterTable } from "@workspace/db";
import {
  ListTicketsQueryParams,
  CreateTicketBody,
  GetTicketParams,
  UpdateTicketParams,
  UpdateTicketBody,
  DeleteTicketParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

async function getNextTicketId(): Promise<string> {
  const result = await db
    .insert(ticketCounterTable)
    .values({ id: 1, count: 1 })
    .onConflictDoUpdate({
      target: ticketCounterTable.id,
      set: { count: sql`${ticketCounterTable.count} + 1` },
    })
    .returning();

  const count = result[0].count;
  return `LIFE-${String(count).padStart(3, "0")}`;
}

router.get("/tickets", async (req, res): Promise<void> => {
  const parsed = ListTicketsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { status, category, priority } = parsed.data;

  const conditions = [];
  if (status) conditions.push(eq(ticketsTable.status, status));
  if (category) conditions.push(eq(ticketsTable.category, category));
  if (priority) conditions.push(eq(ticketsTable.priority, priority));

  const tickets =
    conditions.length > 0
      ? await db
          .select()
          .from(ticketsTable)
          .where(and(...conditions))
          .orderBy(ticketsTable.createdAt)
      : await db.select().from(ticketsTable).orderBy(ticketsTable.createdAt);

  res.json(
    tickets.map((t) => ({
      ...t,
      dueDate: t.dueDate ?? null,
      description: t.description ?? null,
      notes: t.notes ?? null,
      createdAt: t.createdAt.toISOString(),
      updatedAt: t.updatedAt?.toISOString() ?? null,
    }))
  );
});

router.post("/tickets", async (req, res): Promise<void> => {
  const parsed = CreateTicketBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const ticketId = await getNextTicketId();

  const [ticket] = await db
    .insert(ticketsTable)
    .values({ ...parsed.data, ticketId })
    .returning();

  res.status(201).json({
    ...ticket,
    dueDate: ticket.dueDate ?? null,
    description: ticket.description ?? null,
    notes: ticket.notes ?? null,
    createdAt: ticket.createdAt.toISOString(),
    updatedAt: ticket.updatedAt?.toISOString() ?? null,
  });
});

router.get("/tickets/summary", async (_req, res): Promise<void> => {
  const tickets = await db.select().from(ticketsTable);

  const now = new Date();
  const summary = {
    total: tickets.length,
    overdue: tickets.filter((t) => {
      if (!t.dueDate || t.status === "Done") return false;
      return new Date(t.dueDate) < now;
    }).length,
    byStatus: {} as Record<string, number>,
    byPriority: {} as Record<string, number>,
    byCategory: {} as Record<string, number>,
  };

  for (const ticket of tickets) {
    summary.byStatus[ticket.status] = (summary.byStatus[ticket.status] ?? 0) + 1;
    summary.byPriority[ticket.priority] = (summary.byPriority[ticket.priority] ?? 0) + 1;
    summary.byCategory[ticket.category] = (summary.byCategory[ticket.category] ?? 0) + 1;
  }

  res.json(summary);
});

router.get("/tickets/suggestions", async (_req, res): Promise<void> => {
  const now = new Date();

  const tickets = await db
    .select()
    .from(ticketsTable)
    .where(
      and(
        eq(ticketsTable.status, "To Do"),
        sql`${ticketsTable.status} != 'Done'`
      )
    );

  const active = tickets.filter((t) => t.status !== "Done");

  const priorityOrder: Record<string, number> = { High: 0, Medium: 1, Low: 2 };

  const scored = active.map((t) => {
    let score = priorityOrder[t.priority] ?? 2;
    if (t.dueDate) {
      const due = new Date(t.dueDate);
      const daysUntilDue = (due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
      if (daysUntilDue < 0) score -= 10;
      else if (daysUntilDue < 3) score -= 5;
      else if (daysUntilDue < 7) score -= 2;
    }
    return { ticket: t, score };
  });

  scored.sort((a, b) => a.score - b.score);

  const suggestions = scored.slice(0, 5).map(({ ticket: t }) => ({
    ...t,
    dueDate: t.dueDate ?? null,
    description: t.description ?? null,
    notes: t.notes ?? null,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt?.toISOString() ?? null,
  }));

  res.json(suggestions);
});

router.get("/tickets/:id", async (req, res): Promise<void> => {
  const params = GetTicketParams.safeParse({ id: req.params.id });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [ticket] = await db
    .select()
    .from(ticketsTable)
    .where(eq(ticketsTable.id, params.data.id));

  if (!ticket) {
    res.status(404).json({ error: "Ticket not found" });
    return;
  }

  res.json({
    ...ticket,
    dueDate: ticket.dueDate ?? null,
    description: ticket.description ?? null,
    notes: ticket.notes ?? null,
    createdAt: ticket.createdAt.toISOString(),
    updatedAt: ticket.updatedAt?.toISOString() ?? null,
  });
});

router.patch("/tickets/:id", async (req, res): Promise<void> => {
  const params = UpdateTicketParams.safeParse({ id: req.params.id });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateTicketBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [ticket] = await db
    .update(ticketsTable)
    .set(parsed.data)
    .where(eq(ticketsTable.id, params.data.id))
    .returning();

  if (!ticket) {
    res.status(404).json({ error: "Ticket not found" });
    return;
  }

  res.json({
    ...ticket,
    dueDate: ticket.dueDate ?? null,
    description: ticket.description ?? null,
    notes: ticket.notes ?? null,
    createdAt: ticket.createdAt.toISOString(),
    updatedAt: ticket.updatedAt?.toISOString() ?? null,
  });
});

router.delete("/tickets/:id", async (req, res): Promise<void> => {
  const params = DeleteTicketParams.safeParse({ id: req.params.id });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [ticket] = await db
    .delete(ticketsTable)
    .where(eq(ticketsTable.id, params.data.id))
    .returning();

  if (!ticket) {
    res.status(404).json({ error: "Ticket not found" });
    return;
  }

  res.sendStatus(204);
});

export default router;
