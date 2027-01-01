// Every request, unchanged, goes to the app's Worker.
const alias = { fetch: (request, env) => env.APP.fetch(request) };
export default alias;
