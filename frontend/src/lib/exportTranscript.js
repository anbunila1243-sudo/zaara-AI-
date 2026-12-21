import { formatFullDateTime } from "../components/formatTime";

export function exportTranscriptFile(messages) {
  if (!Array.isArray(messages) || messages.length === 0) {
    return;
  }

  const lines = messages.map((msg) => {
    const stamp = formatFullDateTime(msg.createdAt);
    return `[${stamp}] ${String(msg.role || "assistant").toUpperCase()}: ${msg.text}`;
  });

  const blob = new Blob([lines.join("\n\n")], {
    type: "text/plain;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `jarvis-transcript-${new Date().toISOString().slice(0, 10)}.txt`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
