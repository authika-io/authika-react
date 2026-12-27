import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { arrive, issuer, secret, setup, until, visit } from "./fixture.mjs";
globalThis.IS_REACT_ACT_ENVIRONMENT = false;
const { createElement: h, StrictMode } = await import("react");
const { createRoot } = await import("react-dom/client");
const { BrowserRouter, Route, Routes, useLocation, useNavigate } = await import("react-router");
const { RequireSession, SessionCallback, SessionProvider, useSession } = await import("./index.mjs");

let root;
afterEach(() => { root?.unmount(); root = undefined; });

function mount(store) {
  let session;
  function Page({ name }) {
    session = useSession();
    return h("p", null, name + " " + session.status);
  }
  function Callback() {
    const navigate = useNavigate();
    return h(SessionCallback, { onReturn: path => navigate(path, { replace: true }), failed: h("p", null, "failed") });
  }
  function Reports() {
    const { pathname, search } = useLocation();
    return h(RequireSession, { returnPath: pathname + search, failed: h("p", null, "failed") }, h(Page, { name: "reports" }));
  }
  root = createRoot(document.querySelector("#app"));
  // Strict mode mounts every component twice and runs every effect twice.
  root.render(h(StrictMode, null, h(SessionProvider, { store }, h(BrowserRouter, null, h(Routes, null,
    h(Route, { path: "/", element: h(Page, { name: "home" }) }),
    h(Route, { path: "/reports", element: h(Reports) }),
    h(Route, { path: "/callback", element: h(Callback) }))))));
  return { text: () => document.querySelector("#app").textContent, session: () => session };
}

test("concurrent initialization exchanges the code once and returns to the route", async () => {
  const demo = setup();
  await arrive(demo, "/reports?tab=1");
  const { text, session } = mount(demo.store);
  await until(() => text() === "reports authenticated");
  assert.equal(location.pathname + location.search, "/reports?tab=1");
  assert.equal(session().subject, "alice");
  assert.deepEqual(demo.calls, ["authorization_code"]);
  assert.ok(!document.documentElement.outerHTML.includes(secret));
});

test("two roots sharing a store initialize once", async () => {
  const demo = setup();
  await arrive(demo, "/");
  const other = createRoot(document.createElement("div"));
  other.render(h(StrictMode, null, h(SessionProvider, { store: demo.store })));
  const { text } = mount(demo.store);
  await until(() => text() === "home authenticated");
  assert.deepEqual(demo.calls, ["authorization_code"]);
  other.unmount();
});

test("a protected route renders nothing and starts exactly one login", async () => {
  const demo = setup();
  visit("/reports?tab=2");
  const { text } = mount(demo.store);
  await until(() => demo.redirects.length > 0);
  await new Promise(resolve => setTimeout(resolve, 20));
  assert.equal(demo.redirects.length, 1);
  assert.equal(text(), "");
  const [transaction] = [...demo.values.values()].map(value => JSON.parse(value));
  assert.equal(transaction.returnPath, "/reports?tab=2");
  assert.equal(new URL(demo.redirects[0]).searchParams.get("state"), transaction.state);
});

test("a rejected callback shows the failure without the code or a redirect loop", async () => {
  const demo = setup();
  await arrive(demo, "/reports", { state: "wrong" });
  const { text } = mount(demo.store);
  await until(() => text() === "failed");
  assert.equal(location.href, "http://127.0.0.1:9000/callback");
  assert.deepEqual([demo.calls, demo.redirects], [[], []]);
});

test("a reload starts anonymous and replays nothing", async () => {
  const demo = setup();
  await arrive(demo, "/");
  const first = mount(demo.store);
  await until(() => first.text() === "home authenticated");
  root.unmount();
  const reloaded = setup({ storage: demo.values });
  const { text } = mount(reloaded.store);
  await until(() => text() === "home anonymous");
  assert.deepEqual(reloaded.calls, []);
});

test("logout hides protected content at once, even during an outage", async () => {
  const demo = setup({ adapters: { revoke: () => { throw new Error(secret); } } });
  await arrive(demo, "/reports");
  const { text, session } = mount(demo.store);
  await until(() => text() === "reports authenticated");
  assert.equal(session().tokenFor(issuer + "/userinfo"), secret);
  assert.equal(session().tokenFor("http://127.0.0.1:8081/west/userinfo"), undefined);
  await assert.rejects(session().logout(), { message: "Sign-out could not be confirmed" });
  await until(() => text() === "");
  assert.equal(session().tokenFor(issuer + "/userinfo"), undefined);
});

test("useSession requires a provider", async () => {
  let failure;
  root = createRoot(document.querySelector("#app"), { onUncaughtError: error => { failure = error; } });
  root.render(h(() => { useSession(); return null; }));
  await until(() => failure);
  assert.match(failure.message, /SessionProvider/);
});
