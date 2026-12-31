// Signing in with Google: OpenID Connect's code flow, by hand. The browser goes to Google and comes back with a code, and this
// server alone trades it for a token that says who they are. All that is asked for, and all that is kept, is the number Google
// has for them.
//
// accounts.js knows a way to sign in by these two functions, address and who, so that another one can stand beside it.
import { isLate, Trouble, WAIT } from './trouble.js';

// Google's addresses. Tests put a stand-in here.
export const GOOGLE = { signIn: 'https://accounts.google.com/o/oauth2/v2/auth', token: 'https://oauth2.googleapis.com/token' };
const ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];

// What the log says for the refusals an owner can mend, by the codes of OAuth. Google's own words stay here: see Trouble.
const SAID = {
  invalid_client: 'it does not take GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET',
  redirect_uri_mismatch: 'the client in Google Cloud does not have this server’s redirect address',
  invalid_grant: 'the code is used up or too old',
};

const base64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const claimsOf = (token) => {
  try {
    const bytes = Uint8Array.from(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes)) ?? {};
  } catch {
    return {};
  }
};

export function google({ id, secret }) {
  return {
    /**
     * Where the browser goes to sign in. back: our address it comes back to. Google asks each time which account it is to be. It would
     * otherwise send whoever is signed in there straight back, and on a shared computer that may be the student before.
     */
    async address({ back, state, nonce, verifier }) {
      const challenge = base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
      const asked = { client_id: id, redirect_uri: back, response_type: 'code', scope: 'openid', state, nonce, code_challenge: challenge, code_challenge_method: 'S256', prompt: 'select_account' };
      return `${GOOGLE.signIn}?${new URLSearchParams(asked)}`;
    },

    /** Who came back with this code: the number Google has for them. */
    async who({ code, back, nonce, verifier }) {
      let answer;
      let said;
      try {
        answer = await fetch(GOOGLE.token, {
          method: 'POST',
          body: new URLSearchParams({ client_id: id, client_secret: secret, code, code_verifier: verifier, grant_type: 'authorization_code', redirect_uri: back }),
          redirect: 'manual',
          signal: AbortSignal.timeout(WAIT),
        });
        said = await answer.json();
      } catch (err) {
        throw new Trouble(`Google: ${isLate(err) ? `no answer in ${WAIT / 1000} seconds` : answer ? 'its answer can’t be read' : 'it can’t be reached'}`);
      }
      if (!answer.ok) throw new Trouble(`Google: ${(Object.hasOwn(SAID, said?.error) && SAID[said.error]) || 'it turned the sign-in down'}`);
      // The token came straight from Google over TLS, which stands for its signature (OpenID Connect Core 3.1.3.7). What it says
      // must still be for this server and for this sign-in.
      const { iss, aud, exp, nonce: theirs, sub } = claimsOf(said?.id_token);
      const wrong = !ISSUERS.includes(iss) ? 'who made it' : aud !== id ? 'whom it is for' : !(exp * 1000 > Date.now()) ? 'its time' : theirs !== nonce ? 'its nonce' : !(typeof sub === 'string' && /^[\x21-\x7e]{1,255}$/.test(sub)) ? 'the account' : '';
      if (wrong) throw new Trouble(`Google: the token is not one to go by, for ${wrong}`);
      return sub;
    },
  };
}
