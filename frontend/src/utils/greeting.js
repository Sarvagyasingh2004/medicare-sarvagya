// "Good morning" / "Good afternoon" / "Good evening" by the user's local time.
export function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}
