/** Full-screen felt while the TV board loads (covers the site header, like the board itself). */
export default function Loading() {
  return (
    <div
      role="status"
      className="felt fixed inset-0 z-50 flex items-center justify-center bg-background"
    >
      <p className="font-display text-[4vh] font-bold tracking-wide text-brass uppercase">
        Hove Park Tavern Ladder
      </p>
    </div>
  );
}
