export function callbackDestination(next: string | null, home: URL) {
  if (!next?.startsWith("/") || !URL.canParse(next, home)) return home;
  const target = new URL(next, home);
  return target.origin === home.origin && !target.username && !target.password ? target : home;
}
