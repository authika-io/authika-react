# Authika for React

A provider, hook and route components for React 19 with any router
([#148](https://github.com/authika-io/authika/issues/148)).

Install the package locally with `npm install /path/to/authika-react`. It depends
on a reviewed commit of [@authika/js](https://github.com/authika-io/authika-js),
whose guide explains the client adapters and the session store.

```js
// session.js
import { demoClient } from "@authika/js";
import { sessionStore } from "@authika/js/store";

export const store = sessionStore(demoClient({ realm: "east", exchange, verifyIdToken, userinfo, revoke }));
```

This example uses React Router.

```jsx
import { RequireSession, SessionCallback, SessionProvider, useSession } from "@authika/react";

function Callback() {
  const navigate = useNavigate();
  return <SessionCallback onReturn={path => navigate(path, { replace: true })} failed={<SignInFailed />} />;
}

function Private({ children }) {
  const { pathname, search } = useLocation();
  return <RequireSession returnPath={pathname + search} failed={<SignInFailed />}>{children}</RequireSession>;
}

createRoot(root).render(
  <SessionProvider store={store}>
    <BrowserRouter>
      <Routes>
        <Route path="/reports" element={<Private><Reports /></Private>} />
        <Route path="/callback" element={<Callback />} />
      </Routes>
    </BrowserRouter>
  </SessionProvider>,
);
```

Create the store outside of components. Strict mode and several roots can then
initialize at the same time without redeeming the code twice.

`useSession()` returns `status`, `subject` and the actions `login`, `logout`,
`check` and `tokenFor`. The status is `loading`, `anonymous`, `authenticated`
or `error`. `logout()` hides protected content at once and rejects if the
issuer did not confirm revocation. A mounted `RequireSession` then stays empty
instead of signing in again, so navigate to a public page. `tokenFor(url)`
returns the bearer only for URLs of the issuer that granted it.

## Security and limits

- Tokens stay in memory. A reload starts anonymous, and `login()` signs the
  visitor in again.
- The code leaves the address bar before the exchange. Startup is shared, so
  it is redeemed once however often the application initializes.
- Guards protect the interface only. Every API must check access itself.
- Only the two synthetic loopback realms are supported. Human security review
  is required before extending this.

Run `npm ci --ignore-scripts`, `npm test` and `npm run types`. The tests run the real framework
and store in jsdom with simulated adapters. A real browser has not been tested.
