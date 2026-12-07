import type { MemoryCategory, MemoryItem } from "../types.js";

const labels: Record<MemoryCategory, string> = {
  preference: "Preference",
  plan_setting: "Plan setting",
  learning_goal: "Learning goal",
  self_reported_habit: "Trading habit",
};

export function MemoryItems({
  items,
  busy,
  onEdit,
  onDelete,
}: {
  items: MemoryItem[];
  busy: boolean;
  onEdit(item: MemoryItem): void;
  onDelete(item: MemoryItem): void;
}) {
  if (items.length === 0) return <p className="memory-empty">No memories saved yet.</p>;
  return (
    <div className="memory-items">
      {items.map((item) => (
        <article className="memory-item" key={item.id}>
          <span>{labels[item.category]}</span>
          <p>{item.content}</p>
          <div>
            <button type="button" onClick={() => onEdit(item)}>Edit</button>
            <button type="button" disabled={busy} onClick={() => onDelete(item)}>
              Forget
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}
