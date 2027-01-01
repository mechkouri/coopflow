// Passes every request to the app's Worker over its public address. A service binding did not work:
// bound calls get no slack on the free plan's CPU limit, and many requests failed.
const APP_HOST = "coopflow.saidmechkouri.workers.dev";

const alias = {
  async fetch(request, env) {
    const url = new URL(request.url);
    const publicHost = url.host;
    url.host = APP_HOST;

    const forwarded = new Request(url, request);
    // The app accepts a form only if its Origin matches its own host. Translate our own origin and no other,
    // so a form posted from any other site is still refused.
    if (request.headers.get("origin") === `https://${publicHost}`) {
      forwarded.headers.set("origin", `https://${APP_HOST}`);
    }
    // Who is visiting, for the quotation form's limit. The app believes it only with the shared key,
    // and set() replaces anything the visitor sent under these names.
    forwarded.headers.set("x-coopflow-client", request.headers.get("cf-connecting-ip") ?? "unknown");
    forwarded.headers.set("x-coopflow-key", env.PROXY_KEY ?? "");
    const response = await fetch(forwarded, { redirect: "manual" });

    const location = response.headers.get("location");
    if (!location?.includes(APP_HOST)) return response;
    const rewritten = new Response(response.body, response);
    rewritten.headers.set("location", location.replace(APP_HOST, publicHost));
    return rewritten;
  },
};
export default alias;
