/**
 * Does this server have Claude credentials? On a host they come from ANTHROPIC_API_KEY or
 * ANTHROPIC_AUTH_TOKEN. On Nikhil's PC they come from `ant auth login`: the Anthropic SDK reads that
 * sign-in by itself (no key in any file of ours), so we only ask the `ant` CLI whether one is active.
 * We never read, log or copy the credential.
 */
import { execFile } from 'node:child_process';

let login: boolean | null = null;

export const envCredential = () => !!process.env.ANTHROPIC_API_KEY || !!process.env.ANTHROPIC_AUTH_TOKEN || !!process.env.ANTHROPIC_PROFILE;

/** True when `ant auth status` lists an active credential. Checked once at start; call again to refresh. */
export function detectLogin(run: (cb: (out: string | null) => void) => void = antStatus): Promise<boolean> {
  return new Promise((ok) =>
    run((out) => {
      login = !!out && /\(active\)/.test(out);
      ok(login);
    }),
  );
}

function antStatus(cb: (out: string | null) => void) {
  execFile('ant', ['auth', 'status'], { timeout: 15_000, windowsHide: true, shell: process.platform === 'win32' }, (err, stdout) => cb(err ? null : String(stdout)));
}

export const aiReady = () => envCredential() || login === true;
/** How the server signs in to Claude, for /health and the setup check. */
export const aiSource = () => (process.env.ANTHROPIC_API_KEY ? 'api-key' : process.env.ANTHROPIC_AUTH_TOKEN || process.env.ANTHROPIC_PROFILE ? 'token' : login ? 'ant-login' : 'none');
