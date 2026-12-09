/**
 * GET /pair: the page the PC's QR code opens. Phone cameras open https links in the browser, and browsers
 * will not open a typed or pasted app link, but they do follow an intent:// link that the user taps.
 * The app key rides in the #fragment, which browsers never send to the server; the page drops it from
 * the address bar once read. No secrets live in this file.
 */
export const PAIR_HTML = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer"><title>Connect UPSC Prepare</title>
<style>
body{font-family:system-ui,sans-serif;margin:24px auto;max-width:460px;padding:0 20px;color:#16181d;line-height:1.45}
h1{font-size:24px;margin:24px 0 8px}a.b{display:block;background:#1f3c88;color:#fff;padding:18px;border-radius:14px;text-align:center;text-decoration:none;font-weight:700;font-size:18px;margin:20px 0}
small{color:#5b6070}code{display:block;word-break:break-all;background:#f1f2f6;padding:10px;border-radius:8px;font-size:12px}
</style></head><body>
<h1>Connect the app to your PC</h1>
<p id="m">Tap the button. The app opens and asks “Use this PC for Claude?”.</p>
<a class="b" id="go" href="#">Open in UPSC Prepare</a>
<small>If nothing opens: copy this link, then in the app go to Settings → Claude (AI) and paste it into Server address.</small>
<code id="l"></code>
<script>
(function () {
  var h = new URLSearchParams(location.hash.slice(1));
  var k = h.get('k') || '';
  var q = 'u=' + encodeURIComponent(location.origin) + '&k=' + encodeURIComponent(k);
  document.getElementById('l').textContent = 'targetupsc://pair?' + q;
  document.getElementById('go').href = 'intent://pair?' + q + '#Intent;scheme=targetupsc;package=com.nikhil9989.targetupsc;end';
  if (!k) document.getElementById('m').textContent = 'This page needs the code from the PC. Run server\\\\pc\\\\setup.ps1 again and scan its QR code.';
  history.replaceState(null, '', location.pathname);
})();
</script></body></html>`;
