"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, Check, ChevronDown, Pencil, Plus, Trash2, Users, X } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  addReceivable,
  CATEGORIES,
  deleteReceivable,
  getReceivablePeople,
  getReceivables,
  markReceivablePaid,
  updateReceivable,
  type Category,
  type Receivable,
} from "@/lib/api";

function getToday() {
  const today = new Date();
  return new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function parseReceivableDate(value: string) {
  return new Date(`${value}T00:00:00`);
}

function formatReceivableDate(value: string) {
  return parseReceivableDate(value).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

const emptyForm = () => ({
  person: "",
  category: "Food" as Category,
  amount: "",
  date: getToday(),
  notes: "",
});

export function ReceivablesManager() {
  const [receivables, setReceivables] = useState<Receivable[]>([]);
  const [people, setPeople] = useState<string[]>([]);
  const [selectedPerson, setSelectedPerson] = useState("All");
  const [formData, setFormData] = useState(emptyForm);
  const [editing, setEditing] = useState<Receivable | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Receivable | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [personSuggestionsOpen, setPersonSuggestionsOpen] = useState(false);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    const [receivableData, personData] = await Promise.all([
      getReceivables(),
      getReceivablePeople(),
    ]);
    setReceivables(receivableData);
    setPeople(personData);
  }, []);

  useEffect(() => {
    loadData()
      .catch((loadError) => setError(loadError instanceof Error ? loadError.message : "Could not load receivables"))
      .finally(() => setLoading(false));
  }, [loadData]);

  const filteredReceivables = useMemo(
    () => selectedPerson === "All"
      ? receivables
      : receivables.filter((entry) => entry.person === selectedPerson),
    [receivables, selectedPerson],
  );
  const unpaidEntries = receivables.filter((entry) => !entry.is_paid);
  const totalOwed = unpaidEntries.reduce((total, entry) => total + entry.amount, 0);
  const owedByPerson = useMemo(() => {
    const totals = new Map<string, number>();
    for (const entry of receivables) {
      if (entry.is_paid) continue;
      totals.set(entry.person, (totals.get(entry.person) || 0) + entry.amount);
    }
    return Array.from(totals.entries()).sort(([personA], [personB]) => personA.localeCompare(personB));
  }, [receivables]);
  const matchingPeople = useMemo(() => {
    const query = formData.person.trim().toLocaleLowerCase();
    return people.filter((person) => !query || person.toLocaleLowerCase().includes(query));
  }, [formData.person, people]);

  function startNewEntry() {
    setEditing(null);
    setFormData(emptyForm());
    setPersonSuggestionsOpen(false);
    setDatePickerOpen(false);
    setError("");
    setFormOpen(true);
  }

  function startEditing(entry: Receivable) {
    setEditing(entry);
    setFormData({
      person: entry.person,
      category: entry.category,
      amount: String(entry.amount),
      date: entry.date,
      notes: entry.notes,
    });
    setPersonSuggestionsOpen(false);
    setDatePickerOpen(false);
    setError("");
    setFormOpen(true);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const amount = Number(formData.amount);
      if (editing) {
        await updateReceivable(editing.id, formData.person.trim(), formData.category, amount, formData.date, formData.notes);
      } else {
        await addReceivable(formData.person.trim(), formData.category, amount, formData.date, formData.notes);
      }
      await loadData();
      setFormOpen(false);
      setEditing(null);
      setFormData(emptyForm());
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not save receivable");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMarkPaid(entry: Receivable) {
    setError("");
    try {
      await markReceivablePaid(entry.id);
      await loadData();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Could not update receivable");
    }
  }

  function handleDelete(entry: Receivable) {
    setPendingDelete(entry);
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    setError("");
    setDeleting(true);
    try {
      await deleteReceivable(pendingDelete.id);
      setPendingDelete(null);
      await loadData();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Could not delete receivable");
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Receivables</h1>
          <p className="mt-1 text-muted-foreground">Keep track of money people owe you.</p>
        </div>
        <button
          type="button"
          onClick={startNewEntry}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 font-medium text-primary-foreground hover:bg-primary/90"
        >
          <Plus className="h-5 w-5" />
          Add receivable
        </button>
      </div>

      {error && <p className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive" role="alert">{error}</p>}

      <AlertDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open && !deleting) setPendingDelete(null);
        }}
      >
        <AlertDialogContent className="border-border bg-card text-card-foreground">
          <AlertDialogHeader>
            <div className="mb-1 flex h-10 w-10 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <Trash2 className="h-5 w-5" />
            </div>
            <AlertDialogTitle>Delete this receivable?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDelete && (
                <>This will permanently delete the ₹{pendingDelete.amount.toLocaleString()} receivable for {pendingDelete.person}.</>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Keep receivable</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              onClick={(event) => {
                event.preventDefault();
                void confirmDelete();
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? "Deleting..." : "Delete receivable"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {formOpen && (
        <section className="rounded-xl border border-border bg-card p-6 shadow-sm">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-lg font-semibold">{editing ? "Edit receivable" : "Add receivable"}</h2>
            <button type="button" onClick={() => setFormOpen(false)} aria-label="Close form" className="rounded p-1 text-muted-foreground hover:bg-muted">
              <X className="h-5 w-5" />
            </button>
          </div>
          <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-medium">
              Person
              <div className="relative mt-2">
                <input
                  required
                  maxLength={100}
                  autoComplete="off"
                  role="combobox"
                  aria-autocomplete="list"
                  aria-expanded={personSuggestionsOpen}
                  aria-controls="receivable-people-options"
                  value={formData.person}
                  onFocus={() => setPersonSuggestionsOpen(true)}
                  onBlur={() => window.setTimeout(() => setPersonSuggestionsOpen(false), 120)}
                  onChange={(event) => {
                    setFormData({ ...formData, person: event.target.value });
                    setPersonSuggestionsOpen(true);
                  }}
                  placeholder="Choose a person or type a new name"
                  className="w-full rounded-lg border border-border bg-input px-4 py-2.5"
                />
                {personSuggestionsOpen && matchingPeople.length > 0 && (
                  <ul
                    id="receivable-people-options"
                    role="listbox"
                    className="absolute inset-x-0 top-full z-50 mt-1 max-h-52 overflow-y-auto rounded-lg border border-border bg-popover p-1.5 text-popover-foreground shadow-lg"
                  >
                    {matchingPeople.map((person) => (
                      <li key={person} role="option" aria-selected={formData.person === person}>
                        <button
                          type="button"
                          onMouseDown={(event) => event.preventDefault()}
                          onClick={() => {
                            setFormData({ ...formData, person });
                            setPersonSuggestionsOpen(false);
                          }}
                          className="w-full rounded-md px-3 py-2 text-left text-sm hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:text-accent-foreground focus-visible:outline-none"
                        >
                          {person}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <span className="mt-1 block text-xs font-normal text-muted-foreground">New names are saved as you add a receivable.</span>
            </label>
            <label className="text-sm font-medium">
              Amount (₹)
              <input
                required
                type="number"
                min="0.01"
                step="0.01"
                value={formData.amount}
                onChange={(event) => setFormData({ ...formData, amount: event.target.value })}
                placeholder="0.00"
                className="mt-2 w-full rounded-lg border border-border bg-input px-4 py-2.5"
              />
            </label>
            <label className="text-sm font-medium">
              Category
              <select
                value={formData.category}
                onChange={(event) => setFormData({ ...formData, category: event.target.value as Category })}
                className="mt-2 w-full rounded-lg border border-border bg-input px-4 py-2.5"
              >
                {CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
              </select>
            </label>
            <div className="text-sm font-medium">
              <span className="block">Date</span>
              <Popover open={datePickerOpen} onOpenChange={setDatePickerOpen}>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    aria-label={`Choose date, currently ${formatReceivableDate(formData.date)}`}
                    className="mt-2 inline-flex w-full items-center gap-3 rounded-lg border border-border bg-input px-4 py-2.5 text-left font-normal transition-colors hover:bg-muted focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <CalendarDays className="h-5 w-5 shrink-0 text-primary" />
                    <span className="flex-1">{formatReceivableDate(formData.date)}</span>
                    <ChevronDown className="h-4 w-4 text-muted-foreground" />
                  </button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={parseReceivableDate(formData.date)}
                    onSelect={(selectedDate) => {
                      if (!selectedDate) return;
                      const localDate = new Date(
                        selectedDate.getTime() - selectedDate.getTimezoneOffset() * 60000,
                      ).toISOString().slice(0, 10);
                      setFormData({ ...formData, date: localDate });
                      setDatePickerOpen(false);
                    }}
                    disabled={{ after: parseReceivableDate(getToday()) }}
                    defaultMonth={parseReceivableDate(formData.date)}
                    captionLayout="dropdown"
                    fromYear={new Date().getFullYear() - 10}
                    toYear={new Date().getFullYear()}
                  />
                </PopoverContent>
              </Popover>
            </div>
            <label className="text-sm font-medium sm:col-span-2">
              Note <span className="font-normal text-muted-foreground">(optional)</span>
              <textarea
                maxLength={500}
                rows={3}
                value={formData.notes}
                onChange={(event) => setFormData({ ...formData, notes: event.target.value })}
                placeholder="What was the money for?"
                className="mt-2 w-full resize-none rounded-lg border border-border bg-input px-4 py-2.5"
              />
            </label>
            <div className="flex gap-3 sm:col-span-2">
              <button type="button" onClick={() => setFormOpen(false)} className="flex-1 rounded-lg border border-border px-4 py-2.5 font-medium hover:bg-muted">
                Cancel
              </button>
              <button type="submit" disabled={submitting} className="flex-1 rounded-lg bg-primary px-4 py-2.5 font-medium text-primary-foreground disabled:opacity-60">
                {submitting ? "Saving..." : editing ? "Save changes" : "Add receivable"}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <p className="text-sm text-muted-foreground">Total owed to you</p>
          <p className="mt-1 text-2xl font-bold">₹{totalOwed.toLocaleString()}</p>
          <p className="mt-1 text-sm text-muted-foreground">{unpaidEntries.length} unpaid {unpaidEntries.length === 1 ? "entry" : "entries"}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <p className="mb-3 text-sm font-medium text-muted-foreground">Owed by person</p>
          {owedByPerson.length ? (
            <div className="flex flex-wrap gap-2">
              {owedByPerson.map(([person, amount]) => (
                <span key={person} className="rounded-full bg-primary/10 px-3 py-1.5 text-sm">
                  {person}: <strong>₹{amount.toLocaleString()}</strong>
                </span>
              ))}
            </div>
          ) : <p className="text-sm text-muted-foreground">No outstanding balances.</p>}
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-6 shadow-sm">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-semibold">Receivable history</h2>
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            Person
            <select
              value={selectedPerson}
              onChange={(event) => setSelectedPerson(event.target.value)}
              className="rounded-md border border-border bg-background px-3 py-2 text-foreground"
            >
              <option value="All">Everyone</option>
              {people.map((person) => <option key={person} value={person}>{person}</option>)}
            </select>
          </label>
        </div>
        {loading ? (
          <p className="py-10 text-center text-muted-foreground">Loading receivables...</p>
        ) : filteredReceivables.length ? (
          <div className="space-y-3">
            {filteredReceivables.map((entry) => (
              <article key={entry.id} className="flex flex-col gap-4 rounded-lg bg-muted/40 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <div className="rounded-lg bg-primary/10 p-2 text-primary"><Users className="h-5 w-5" /></div>
                  <div>
                    <p className="font-semibold">{entry.person} <span className="font-normal text-muted-foreground">· {entry.category}</span></p>
                    <p className="text-sm text-muted-foreground">{entry.date}{entry.notes ? ` · ${entry.notes}` : ""}</p>
                    <span className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${entry.is_paid ? "bg-muted text-muted-foreground" : "bg-amber-500/10 text-amber-700 dark:text-amber-300"}`}>
                      {entry.is_paid ? "Paid" : "Unpaid"}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3 sm:justify-end">
                  <p className={`font-semibold ${entry.is_paid ? "text-muted-foreground" : "text-foreground"}`}>₹{entry.amount.toLocaleString()}</p>
                  {!entry.is_paid && (
                    <button type="button" onClick={() => handleMarkPaid(entry)} title="Mark as paid" aria-label={`Mark ${entry.person}'s receivable as paid`} className="rounded-lg p-2 text-primary hover:bg-primary/10">
                      <Check className="h-4 w-4" />
                    </button>
                  )}
                  <button type="button" onClick={() => startEditing(entry)} title="Edit receivable" aria-label={`Edit receivable for ${entry.person}`} className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-primary">
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => handleDelete(entry)} title="Delete receivable" aria-label={`Delete receivable for ${entry.person}`} className="rounded-lg p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="py-10 text-center text-muted-foreground">
            <Users className="mx-auto mb-3 h-10 w-10 opacity-40" />
            <p>No receivables yet. Add one to start tracking money owed to you.</p>
          </div>
        )}
      </section>
    </div>
  );
}
