/** Runs once when the server starts: the regular exchange with Poski REAL (idle until its access is filled in). */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { schedulePoski } = await import("./lib/poski/jobs");
  schedulePoski();
}
