"use client";

export function Masked({ value }: { value: string }) {
  return <span className="tnum">{value}</span>;
}

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          alert("Copied to clipboard.");
        } catch {
          alert(text);
        }
      }}
    >
      {label}
    </button>
  );
}
