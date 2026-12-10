import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/**
 * Copy page for the daily feed message.
 *
 * WhatsApp Desktop turns emoji from a wa.me share link into ? boxes, but keeps
 * them when the text is pasted. The feed email links here with the message in
 * ?t=; this page shows it and copies it to the clipboard with one tap.
 * Public (under /api/internal), shows only the text in its own link, escaped.
 */
function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** WhatsApp-style preview: *bold* and _italic_. Input already escaped. */
function preview(escaped: string): string {
  return escaped
    .replace(/\*([^*\n]+)\*/g, '<b>$1</b>')
    .replace(/(^|[\s(])_([^_\n]+)_/g, '$1<i>$2</i>')
    .replace(/\n/g, '<br>');
}

export async function GET(request: Request) {
  const text = (new URL(request.url).searchParams.get('t') ?? '').slice(0, 5000);
  const safe = escapeHtml(text);
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Flying-fox feeds for WhatsApp</title>
<style>
  body{margin:0;background:#efeae2;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#111}
  .wrap{max-width:560px;margin:0 auto;padding:20px 14px 40px}
  .bubble{background:#d9fdd3;border-radius:10px;padding:12px 14px;font-size:15px;line-height:1.45;box-shadow:0 1px 1px rgba(0,0,0,.12)}
  .btn{display:block;width:100%;box-sizing:border-box;margin-top:16px;padding:14px;border:0;border-radius:8px;font-size:17px;font-weight:600;cursor:pointer;text-align:center;text-decoration:none}
  .copy{background:#25D366;color:#fff}
  .open{background:#fff;color:#075e54;border:1px solid #075e54}
  .note{color:#555;font-size:13px;text-align:center;margin-top:10px}
</style></head>
<body><div class="wrap">
  <div class="bubble" id="preview">${preview(safe)}</div>
  <textarea id="raw" style="position:absolute;left:-9999px" readonly>${safe}</textarea>
  <button class="btn copy" id="copy">Copy message</button>
  <a class="btn open" href="whatsapp://">Open WhatsApp</a>
  <p class="note" id="note">Copy, open the shelter group, paste and send.</p>
</div>
<script>
  document.getElementById('copy').addEventListener('click', async function () {
    var t = document.getElementById('raw').value;
    try { await navigator.clipboard.writeText(t); }
    catch (e) { var r = document.getElementById('raw'); r.select(); document.execCommand('copy'); }
    this.textContent = 'Copied ✓';
    document.getElementById('note').textContent = 'Now open the shelter group in WhatsApp, paste and send.';
  });
</script>
</body></html>`;
  return new NextResponse(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}
