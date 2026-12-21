export const STATE_VISUALS = {
  idle: {
    state: "idle",
    label: "I'M LISTENING",
    showEqualizer: false,
    pulseDot: true,
    pillBg: "var(--status-idle-bg)",
    pillBorder: "var(--status-idle-border)",
    pillText: "var(--status-idle-text)",
    dotClass: "bg-red-400",
  },
  thinking: {
    state: "thinking",
    label: "THINKING",
    showEqualizer: true,
    pulseDot: true,
    pillBg: "var(--status-thinking-bg)",
    pillBorder: "var(--status-thinking-border)",
    pillText: "var(--status-thinking-text)",
    dotClass: "bg-red-500",
  },
  speaking: {
    state: "speaking",
    label: "SPEAKING",
    showEqualizer: true,
    pulseDot: true,
    pillBg: "var(--status-connected-bg)",
    pillBorder: "var(--status-connected-border)",
    pillText: "var(--status-connected-text)",
    dotClass: "bg-emerald-400",
  },
  disconnected: {
    state: "disconnected",
    label: "RECONNECTING",
    showEqualizer: false,
    pulseDot: true,
    pillBg: "var(--status-disconnected-bg)",
    pillBorder: "var(--status-disconnected-border)",
    pillText: "var(--status-disconnected-text)",
    dotClass: "bg-zinc-400",
  },
  offline: {
    state: "offline",
    label: "OFFLINE",
    showEqualizer: false,
    pulseDot: false,
    pillBg: "var(--status-disconnected-bg)",
    pillBorder: "var(--status-disconnected-border)",
    pillText: "var(--status-disconnected-text)",
    dotClass: "bg-zinc-500",
  },
};

export function resolveStageState(status = "idle", connected = false) {
  if (!connected) {
    return status === "offline" ? "offline" : "disconnected";
  }
  return STATE_VISUALS[status] ? status : "idle";
}

export function getStateVisuals(state = "idle") {
  return STATE_VISUALS[state] || STATE_VISUALS.idle;
}
