import { useCallback, useEffect, useState } from "react";
import {
  Calendar,
  ChefHat,
  Download,
  Search,
  TrendingUp,
  Users,
} from "lucide-react";
import { motion } from "motion/react";
import { getReport, exportCSV } from "../api/adminLunchApi";
import {
  reportDays,
  shiftYmd,
  relativeDayLabel,
  todayYmd,
} from "../utils/dhaka";

// ========== Summary Card ==========
function SummaryCard({ icon: Icon, label, value, color }) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-4 shadow-card">
      <div className="flex items-center gap-3">
        <div className={`grid size-10 place-items-center rounded-xl ${color}`}>
          <Icon className="size-5" aria-hidden />
        </div>
        <div>
          <p className="text-2xl font-bold">{value}</p>
          <p className="text-xs text-muted">{label}</p>
        </div>
      </div>
    </div>
  );
}

// ========== Bar Chart (plain CSS/SVG, no library) ==========
function DishBarChart({ perDish, total }) {
  // Most ordered first: the kitchen reads this to know what to cook most of
  const sorted = [...perDish].sort((a, b) => b.count - a.count);
  const max = Math.max(...sorted.map((d) => d.count), 1);

  return (
    <div className="rounded-2xl border border-border bg-surface p-5 shadow-card">
      <h3 className="mb-4 text-sm font-semibold">Check-ins per Dish</h3>
      <div className="space-y-4">
        {sorted.map((d, i) => {
          // Bar length is relative to the most popular dish, so the
          // difference between dishes is easy to see; the share is of the
          // day's total, which is the number that gets quoted.
          const width = Math.round((d.count / max) * 100);
          const share = total > 0 ? Math.round((d.count / total) * 100) : 0;

          return (
            <div key={d.name}>
              <div className="mb-1.5 flex items-baseline justify-between gap-3 text-xs">
                <span className="truncate font-medium">
                  {i === 0 && sorted.length > 1 && (
                    <span className="mr-1.5 text-accent" title="Most ordered">★</span>
                  )}
                  {d.name}
                </span>
                <span className="shrink-0 text-muted">
                  <span className={d.count > 0 ? "font-semibold text-fg" : ""}>
                    {d.count}
                  </span>
                  {" · "}
                  {share}%
                </span>
              </div>
              <div className="h-7 overflow-hidden rounded-lg bg-surface-2">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${width}%` }}
                  transition={{ duration: 0.5, ease: "easeOut", delay: i * 0.06 }}
                  className={`h-full rounded-lg ${
                    i === 0
                      ? "bg-linear-to-r from-accent to-accent-hover"
                      : "bg-accent/45"
                  }`}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ========== Employee Table ==========
function EmployeeTable({ employees, search }) {
  const q = search.toLowerCase();
  const filtered = q
    ? employees.filter(
        (e) =>
          e.fullName.toLowerCase().includes(q) ||
          e.employeeId.toLowerCase().includes(q) ||
          e.dishName.toLowerCase().includes(q)
      )
    : employees;

  if (filtered.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted">
        {search ? "No matching employees found." : "No check-ins for this date."}
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-border">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border bg-surface-2/60 text-left">
            <th className="px-4 py-3 font-semibold">Name</th>
            <th className="px-4 py-3 font-semibold">Employee ID</th>
            <th className="px-4 py-3 font-semibold">Dish</th>
            <th className="px-4 py-3 font-semibold">Checked in</th>
          </tr>
        </thead>
        <tbody>
          {filtered.map((e, i) => (
            <tr key={i} className="border-b border-border last:border-0 hover:bg-surface-2/40 transition">
              <td className="px-4 py-3 font-medium">{e.fullName}</td>
              <td className="px-4 py-3 text-muted">{e.employeeId}</td>
              <td className="px-4 py-3">{e.dishName}</td>
              {/* When they said they were coming, not when they ate.
                  Check-in closes the evening before, so this is almost
                  always the previous day — the date is what makes that
                  readable. */}
              <td className="px-4 py-3 text-muted">
                {new Date(e.checkedInAt).toLocaleString("en-GB", {
                  day: "numeric",
                  month: "short",
                  hour: "numeric",
                  minute: "2-digit",
                  hour12: true,
                  timeZone: "Asia/Dhaka",
                })}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ========== Skeleton ==========
function Skeleton() {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {[1, 2].map((i) => (
          <div key={i} className="h-20 animate-pulse rounded-2xl border border-border bg-surface-2/60" />
        ))}
      </div>
      <div className="h-48 animate-pulse rounded-2xl border border-border bg-surface-2/60" />
    </div>
  );
}

// ========== Main Page ==========
export default function AdminReports() {
  // The last week of days, most recent first. A report is nearly always
  // about today or yesterday; anything older goes through the picker.
  const quickDates = reportDays(6);
  const today = todayYmd();

  // Tomorrow by default: the count the kitchen cooks to
  const [date, setDate] = useState(quickDates[0] ?? today);
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [exporting, setExporting] = useState(false);

  const load = useCallback(async () => {
    if (!date) return;
    setReport(null);
    try {
      const r = await getReport(date);
      setReport(r);
      setError("");
    } catch {
      setError("Could not load report. Please try again.");
    }
  }, [date]);

  useEffect(() => {
    // Wrapped rather than called straight from the effect body: React warns
    // about a synchronous setState there, and the await puts every update
    // after the first render has committed.
    let cancelled = false;

    (async () => {
      await load();
      if (cancelled) return;
    })();

    return () => {
      cancelled = true;
    };
  }, [load]);

  const handleExport = async () => {
    setExporting(true);
    try {
      const csv = await exportCSV(date);
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `lunch-report-${date}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    } finally {
      setExporting(false);
    }
  };

  return (
    <div>
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Lunch Report</h1>
          <p className="mt-1 text-sm text-muted">
            Lunch for{" "}
            <span className="font-semibold text-fg">
              {relativeDayLabel(date).toLowerCase()}
            </span>
            {" — "}who chose what, with totals and CSV export.
          </p>
        </div>
        {report && report.total > 0 && (
          <button
            type="button"
            onClick={handleExport}
            disabled={exporting}
            className="flex h-10 items-center gap-2 rounded-2xl border border-border px-4 text-sm font-medium transition hover:bg-surface-2 disabled:opacity-50"
          >
            <Download className="size-4" />
            Export CSV
          </button>
        )}
      </div>

      {/* Recent working days as quick buttons, and a picker for anything
          older. A date outside the quick list gets a button of its own so
          the selection is always visible. */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Calendar className="size-4 shrink-0 text-muted" aria-hidden />

        {quickDates.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setDate(d)}
            aria-pressed={date === d}
            className={`rounded-xl px-3 py-1.5 text-xs font-medium transition ${
              date === d
                ? "bg-accent text-accent-fg"
                : "bg-surface-2 text-muted hover:text-fg"
            }`}
          >
            {relativeDayLabel(d)}
          </button>
        ))}

        {!quickDates.includes(date) && (
          <button
            type="button"
            aria-pressed
            className="rounded-xl bg-accent px-3 py-1.5 text-xs font-medium text-accent-fg"
          >
            {relativeDayLabel(date)}
          </button>
        )}

        <label className="ml-auto flex items-center gap-2 text-xs text-muted">
          <span className="sr-only sm:not-sr-only">Other date</span>
          <input
            type="date"
            value={date}
            max={shiftYmd(today, 1)}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            className="h-8 rounded-xl border border-border bg-transparent px-2.5 text-xs outline-none transition focus:ring-2 focus:ring-accent/40"
          />
        </label>
      </div>

      <div className="mt-6">
        {error ? (
          <div className="rounded-3xl border border-danger/40 bg-danger/10 p-6 text-center">
            <p className="text-sm text-danger">{error}</p>
            <button type="button" onClick={load} className="mt-3 h-10 rounded-xl bg-accent px-5 text-sm font-medium text-accent-fg">
              Try again
            </button>
          </div>
        ) : !report ? (
          <Skeleton />
        ) : report.total === 0 ? (
          <div className="rounded-3xl border border-dashed border-border bg-surface/60 px-6 py-16 text-center">
            <div className="mx-auto mb-4 grid size-16 place-items-center rounded-2xl bg-accent/15 text-accent">
              <ChefHat className="size-8" />
            </div>
            <p className="font-semibold">No check-ins yet</p>
            <p className="mt-1 text-sm text-muted">
              {relativeDayLabel(date)} — no employees have checked in.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Summary cards */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <SummaryCard icon={Users} label="Total check-ins" value={report.total} color="bg-accent/15 text-accent" />
              <SummaryCard icon={ChefHat} label="Dishes on the menu" value={report.menuDishCount || report.perDish.length} color="bg-success/15 text-success" />
              <SummaryCard
                icon={TrendingUp}
                label="Most ordered"
                value={
                  [...report.perDish].sort((a, b) => b.count - a.count)[0]?.name ?? "—"
                }
                color="bg-warning/15 text-warning"
              />
            </div>

            {/* Bar chart */}
            <DishBarChart perDish={report.perDish} total={report.total} />

            {/* Employee table */}
            <div>
              <div className="mb-3 flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold">Who is having lunch</h3>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search name, ID or dish..."
                    className="h-9 w-56 rounded-xl border border-border bg-transparent pl-9 pr-3 text-xs outline-none transition placeholder:text-muted/50 focus:ring-2 focus:ring-accent/40"
                  />
                </div>
              </div>
              <EmployeeTable employees={report.employees} search={search} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
