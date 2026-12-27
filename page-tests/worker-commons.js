// The Worker (worker/index.js) as page-tests/worker.js runs it: the same in all but where Wikimedia Commons is, which is
// the test's stand-in, at the address in COMMONS.
import { COMMONS } from '../src/media/commons.js';
import worker from '../worker/index.js';

export default {
  fetch(request, env) {
    COMMONS.api = `${env.COMMONS}/w/api.php`;
    COMMONS.domains = [env.COMMONS];
    return worker.fetch(request, env);
  },
};
