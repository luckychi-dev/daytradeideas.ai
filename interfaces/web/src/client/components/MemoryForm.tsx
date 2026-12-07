import type { FormEvent } from "react";
import type { MemoryCategory } from "../types.js";

const categories: Array<{ value: MemoryCategory; label: string }> = [
  { value: "preference", label: "Preference" },
  { value: "plan_setting", label: "Plan setting" },
  { value: "learning_goal", label: "Learning goal" },
  { value: "self_reported_habit", label: "Trading habit" },
];

export function MemoryForm({
  content,
  category,
  editing,
  busy,
  onContent,
  onCategory,
  onCancel,
  onSave,
}: {
  content: string;
  category: MemoryCategory;
  editing: boolean;
  busy: boolean;
  onContent(value: string): void;
  onCategory(value: MemoryCategory): void;
  onCancel(): void;
  onSave(): void;
}) {
  function submit(event: FormEvent) {
    event.preventDefault();
    onSave();
  }

  return (
    <form className="memory-form" onSubmit={submit}>
      <label htmlFor="memory-content">
        {editing ? "Edit this memory" : "Add something to remember"}
      </label>
      <textarea
        id="memory-content"
        rows={3}
        maxLength={1000}
        placeholder="For example: I prefer to review the 5-minute chart before entering."
        value={content}
        onChange={(event) => onContent(event.target.value)}
      />
      <div className="memory-form-actions">
        <select
          aria-label="Memory category"
          value={category}
          onChange={(event) => onCategory(event.target.value as MemoryCategory)}
        >
          {categories.map((item) => (
            <option key={item.value} value={item.value}>{item.label}</option>
          ))}
        </select>
        {editing ? <button type="button" onClick={onCancel}>Cancel</button> : null}
        <button type="submit" disabled={busy || !content.trim()}>
          {editing ? "Save change" : "Remember this"}
        </button>
      </div>
    </form>
  );
}
