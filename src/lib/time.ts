export function timeAgo(dateString: string): string {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(dateString).getTime()) / 1000));
  const steps: [number, string][] = [
    [31536000, "y"],
    [2592000, "mo"],
    [604800, "w"],
    [86400, "d"],
    [3600, "h"],
    [60, "m"],
  ];
  for (const [secs, label] of steps) {
    if (seconds >= secs) return `${Math.floor(seconds / secs)}${label}`;
  }
  return seconds < 5 ? "now" : `${seconds}s`;
}
