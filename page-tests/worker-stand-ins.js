// The Worker (worker/index.js) as page-tests/worker-accounts.js runs it: the same in all but where Neon and Google are, which are
// the test's stand-ins, at the addresses in NEON, GOOGLE_SIGN_IN and GOOGLE_TOKEN.
import { neonConfig } from '@neondatabase/serverless';
import { GOOGLE } from '../worker/google.js';
import worker from '../worker/index.js';

export default {
  fetch(request, env, ctx) {
    neonConfig.fetchEndpoint = env.NEON;
    Object.assign(GOOGLE, { signIn: env.GOOGLE_SIGN_IN, token: env.GOOGLE_TOKEN });
    return worker.fetch(request, env, ctx);
  },
};
