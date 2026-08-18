export async function syncToGoogleSheets(payload: unknown) {
  const url = process.env.GOOGLE_SHEETS_WEBHOOK_URL;
  const secret = process.env.GOOGLE_SHEETS_SHARED_SECRET;
  if (!url || !secret) return;

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ secret, payload }),
  });

  if (!response.ok) {
    throw new Error("No se pudo sincronizar con Google Sheets");
  }
}
