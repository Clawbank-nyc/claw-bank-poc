"use client";

export function StepBasics({
  name,
  description,
  onNameChange,
  onDescriptionChange,
}: {
  name: string;
  description: string;
  onNameChange: (v: string) => void;
  onDescriptionChange: (v: string) => void;
}) {
  return (
    <div className="space-y-6">
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1">Name *</label>
        <input
          className="input"
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          placeholder="My Agent"
          required
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1">Description</label>
        <textarea
          className="input min-h-[100px]"
          value={description}
          onChange={(e) => onDescriptionChange(e.target.value)}
          placeholder="What does this agent do? Who is it for?"
        />
      </div>
    </div>
  );
}
