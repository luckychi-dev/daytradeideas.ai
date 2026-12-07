import { useEffect, useState } from "react";
import {
  clearMemory,
  createMemoryItem,
  deleteMemoryItem,
  disableMemory,
  enableMemory,
  getMemoryStatus,
  updateMemoryItem,
  WebApiError,
} from "../api.js";
import type { MemoryCategory, MemoryItem, MemoryStatus } from "../types.js";
import { CloseIcon, SparkIcon } from "../icons.js";
import { MemoryForm } from "./MemoryForm.js";
import { MemoryItems } from "./MemoryItems.js";

function memoryError(error: unknown): string {
  if (error instanceof WebApiError && error.code === "memory_feature_disabled")
    return "Memory is not available for this deployment yet.";
  if (error instanceof WebApiError && error.code === "memory_disabled")
    return "Turn memory on before adding an item.";
  return "Memory could not be updated. Please try again.";
}

export function MemoryPanel({ open, onClose }: { open: boolean; onClose(): void }) {
  const [status, setStatus] = useState<MemoryStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [content, setContent] = useState("");
  const [category, setCategory] = useState<MemoryCategory>("preference");
  const [editing, setEditing] = useState<MemoryItem | null>(null);
  const [clearArmed, setClearArmed] = useState(false);

  useEffect(() => {
    if (!open) return;
    let current = true;
    setLoading(true);
    setError("");
    void getMemoryStatus()
      .then((result) => { if (current) setStatus(result); })
      .catch((caught) => { if (current) setError(memoryError(caught)); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [open]);

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (caught) {
      setError(memoryError(caught));
    } finally {
      setBusy(false);
    }
  }

  async function toggle() {
    if (!status) return;
    await run(async () => {
      if (status.settings.enabled) {
        await disableMemory();
        setStatus({ ...status, settings: { ...status.settings, enabled: false } });
      } else {
        await enableMemory();
        setStatus({ ...status, settings: { ...status.settings, enabled: true } });
      }
    });
  }

  async function save() {
    const text = content.trim();
    if (!text) return;
    await run(async () => {
      if (editing) {
        const item = await updateMemoryItem(editing.id, category, text);
        setStatus((current) => current ? {
          ...current,
          items: current.items.map((entry) => entry.id === item.id ? item : entry),
        } : current);
        setEditing(null);
      } else {
        const item = await createMemoryItem(category, text);
        setStatus((current) => current ? {
          ...current,
          items: [item, ...current.items],
        } : current);
      }
      setContent("");
    });
  }

  function edit(item: MemoryItem) {
    setEditing(item);
    setCategory(item.category);
    setContent(item.content);
  }

  function resetEdit() {
    setEditing(null);
    setCategory("preference");
    setContent("");
  }

  function remove(item: MemoryItem) {
    void run(async () => {
      await deleteMemoryItem(item.id);
      setStatus((current) => current ? {
        ...current,
        items: current.items.filter((entry) => entry.id !== item.id),
      } : current);
    });
  }

  if (!open) return null;
  const enabled = status?.settings.enabled ?? false;
  return (
    <div className="memory-overlay">
      <button className="memory-scrim" type="button" aria-label="Close memory" onClick={onClose} />
      <section className="memory-panel" role="dialog" aria-modal="true" aria-label="Jason's memory">
        <header className="memory-head">
          <span className="memory-symbol"><SparkIcon /></span>
          <div>
            <h2>Jason’s memory</h2>
            <p>Facts you choose to carry across conversations.</p>
          </div>
          <button type="button" aria-label="Close memory" onClick={onClose}>
            <CloseIcon />
          </button>
        </header>
        {loading ? <p className="memory-loading">Opening memory…</p> : null}
        {error ? <p className="memory-error" role="alert">{error}</p> : null}
        {status && !loading ? (
          <>
            <div className="memory-toggle-row">
              <div>
                <strong>{enabled ? "Memory is on" : "Memory is off"}</strong>
                <p>
                  {enabled
                    ? "Only the saved items below are shared between chats."
                    : "Turn it on when you want Jason to remember your saved facts."}
                </p>
              </div>
              <button
                className={`memory-toggle ${enabled ? "is-on" : ""}`}
                type="button"
                role="switch"
                aria-checked={enabled}
                disabled={busy}
                onClick={() => void toggle()}
              >
                <span />
              </button>
            </div>
            {enabled ? (
              <MemoryForm
                content={content}
                category={category}
                editing={Boolean(editing)}
                busy={busy}
                onContent={setContent}
                onCategory={setCategory}
                onCancel={resetEdit}
                onSave={() => void save()}
              />
            ) : null}
            <MemoryItems
              items={status.items}
              busy={busy}
              onEdit={edit}
              onDelete={remove}
            />
            {status.items.length > 0 ? (
              <button
                className="memory-clear"
                type="button"
                disabled={busy}
                onClick={() => {
                  if (!clearArmed) {
                    setClearArmed(true);
                    return;
                  }
                  void run(async () => {
                    await clearMemory();
                    setStatus({ ...status, settings: { ...status.settings, enabled: false }, items: [] });
                    setClearArmed(false);
                  });
                }}
              >
                {clearArmed ? "Confirm: delete all memories" : "Delete all memories"}
              </button>
            ) : null}
          </>
        ) : null}
      </section>
    </div>
  );
}
