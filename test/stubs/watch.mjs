// The fake watch behind the @system.* stubs. Tests reset it, script its network, then read what the app did.

export const watch = {
  storage: new Map(),
  files: new Map(),
  routes: [],
  requests: [],
  keepScreenOn: null,
  /** (request) => { code, data } to answer, { fail: code } to fail, or null to never answer. */
  respond: () => ({ fail: 7 }),
};

export function resetWatch() {
  watch.storage.clear();
  watch.files.clear();
  watch.routes.length = 0;
  watch.requests.length = 0;
  watch.keepScreenOn = null;
  watch.respond = () => ({ fail: 7 });
}

/** Answer requests from a table of "path?query" (below /api/v1) -> body, status or function. */
export function serve(table) {
  watch.respond = (request) => {
    const key = request.url.replace('https://crossly.net/api/v1', '');
    if (!(key in table)) return { code: 404, data: JSON.stringify({ error: { code: 'not_found' } }) };
    let answer = table[key];
    if (typeof answer === 'function') answer = answer(request);
    if (typeof answer === 'number') return { code: answer, data: JSON.stringify({ error: { code: 'x' } }) };
    if (answer && answer.fail !== undefined) return answer;
    return { code: 200, data: JSON.stringify(answer) };
  };
}
