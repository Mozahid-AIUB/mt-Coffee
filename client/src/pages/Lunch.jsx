import { useCallback, useEffect, useState } from "react";
import { Check, LogIn, LogOut } from "lucide-react";
import { getWeek, checkin, cancelCheckin } from "../api/lunchApi";
import { formatCutoffClock } from "../utils/dhaka";
import { apiErrorMessage } from "../utils/apiError";
import { popupError, popupQuick } from "../utils/popup";

function Skeleton() {
  return (
    <div className="h-72 animate-pulse rounded-3xl border border-border bg-surface-2/60" />
  );
}

export default function Lunch() {
  const [menu, setMenu] = useState(undefined);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [selectedDishId, setSelectedDishId] = useState(null);

  const isCheckedIn = !!menu?.myCheckin;

  const load = useCallback(async () => {
    try {
      const res = await getWeek();
      setMenu(res.data);
      setMessage(res.message);
      setError("");

      // Preselect, so a single-dish menu needs no tap before checking in
      setSelectedDishId((current) => {
        const dishes = res.data?.dishes ?? [];
        if (current && dishes.some((d) => d.id === current)) return current;
        return dishes[0]?.id ?? null;
      });
    } catch {
      setError("Could not load the lunch menu. Please try again.");
    }
  }, []);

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

  const handleCheckin = async (dishId) => {
    setBusy(true);
    try {
      await checkin(menu.id, dishId);
      await popupQuick("Checked in! You will have lunch tomorrow.");
      await load();
    } catch (e) {
      popupError("Could not check in", e.response?.data?.message || apiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const handleCheckout = async () => {
    if (!isCheckedIn) {
      await popupQuick("You are not checked in yet.");
      return;
    }
    setBusy(true);
    try {
      await cancelCheckin(menu.id);
      await popupQuick("Checked out. You won't have lunch tomorrow.");
      await load();
    } catch (e) {
      popupError("Could not check out", e.response?.data?.message || apiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight">Lunch</h1>
      <p className="mt-1 text-sm text-muted">
        Will you have lunch tomorrow?
        {/* The time comes from the menu, since an admin can move it */}
        {menu?.cutoffAt && ` Check-in closes at ${formatCutoffClock(menu.cutoffAt)}.`}
      </p>

      <div className="mt-6">
        {error ? (
          <div className="rounded-3xl border border-danger/40 bg-danger/10 p-6 text-center">
            <p className="text-sm text-danger">{error}</p>
            <button type="button" onClick={load} className="mt-3 h-10 rounded-xl bg-accent px-5 text-sm font-medium text-accent-fg">
              Try again
            </button>
          </div>
        ) : menu === undefined ? (
          <Skeleton />
        ) : menu === null ? (
          <div className="rounded-3xl border border-border bg-surface p-8 text-center">
            <p className="text-muted">{message}</p>
          </div>
        ) : (
          <div className="rounded-3xl border border-border bg-surface p-6">
            <h2 className="text-lg font-semibold">{new Date(menu.date).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</h2>

            {isCheckedIn && (
              <div className="mt-3 rounded-2xl bg-success/15 px-4 py-2.5">
                <p className="text-sm font-medium text-success">
                  ✓ You are checked in — {menu.myCheckin.dishName}
                </p>
              </div>
            )}

            {!isCheckedIn && menu.dishes.length > 0 && (
              <>
                <p className="mt-4 mb-2 text-xs font-medium text-muted">Pick your dish:</p>
                {/* One dish per check-in: the API stores a single dishId,
                    and @@unique([userId, date]) keeps it to one row. */}
                <div className="space-y-2" role="radiogroup" aria-label="Tomorrow's dishes">
                  {menu.dishes.map((dish) => {
                    const selected = dish.id === selectedDishId;
                    return (
                      <button
                        key={dish.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        disabled={busy}
                        onClick={() => setSelectedDishId(dish.id)}
                        className={`flex w-full items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left transition disabled:opacity-60 ${
                          selected
                            ? "border-accent bg-accent/10"
                            : "border-border hover:bg-surface-2"
                        }`}
                      >
                        <span
                          className={`grid size-5 shrink-0 place-items-center rounded-full border-2 transition ${
                            selected ? "border-accent bg-accent" : "border-border"
                          }`}
                        >
                          {selected && <Check className="size-3 text-accent-fg" strokeWidth={3} />}
                        </span>
                        <span className="min-w-0">
                          <span className="block font-medium">{dish.name}</span>
                          {dish.description && (
                            <span className="block text-xs text-muted">{dish.description}</span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={() => handleCheckin(selectedDishId)}
                disabled={busy || (!isCheckedIn && !selectedDishId)}
                className={`flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl font-semibold transition active:scale-[0.98] disabled:opacity-50 ${
                  isCheckedIn
                    ? "border-2 border-success bg-success/15 text-success"
                    : "bg-linear-to-r from-accent to-accent-hover text-accent-fg shadow-lg shadow-accent/30 hover:-translate-y-0.5"
                }`}
              >
                <LogIn className="size-5" />
                {isCheckedIn ? "Checked In ✓" : "Check In"}
              </button>
              <button
                type="button"
                onClick={handleCheckout}
                disabled={busy}
                className={`flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl font-semibold transition active:scale-[0.98] disabled:opacity-50 ${
                  isCheckedIn
                    ? "border-2 border-danger bg-danger/10 text-danger hover:bg-danger/20"
                    : "border-2 border-border text-muted hover:bg-surface-2"
                }`}
              >
                <LogOut className="size-5" />
                {!isCheckedIn ? "Check Out" : "Checked Out ✗"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
