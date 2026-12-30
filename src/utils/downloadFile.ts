/**
 * Reliable binary download helper for .mcaddon / .mcpack / .zip files.
 * Uses same-origin fetch -> Blob -> ObjectURL so browsers and sandboxed iframes
 * preserve the exact .mcpack / .mcaddon filename instead of renaming or blocking.
 */
export async function downloadPackFile(url: string, filename: string): Promise<boolean> {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const buffer = await res.arrayBuffer();
    const blob = new Blob([buffer], { type: 'application/octet-stream' });
    const objectUrl = URL.createObjectURL(blob);

    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = filename;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);

    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 15_000);
    return true;
  } catch {
    // Fallback to direct link navigation if fetch fails
    const fallback = document.createElement('a');
    fallback.href = url;
    fallback.download = filename;
    fallback.style.display = 'none';
    document.body.appendChild(fallback);
    fallback.click();
    document.body.removeChild(fallback);
    return false;
  }
}
