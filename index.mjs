import { createContext, createElement, useContext, useEffect, useMemo, useRef, useSyncExternalStore } from "react";

const Session = createContext(undefined);

/** Share one store. Create it outside of any component. */
export function SessionProvider({ store, children }) {
  // The store runs its startup once, however often effects are replayed.
  useEffect(() => { store.start(); }, [store]);
  return createElement(Session.Provider, { value: store }, children);
}

function useStore() {
  const store = useContext(Session);
  if (!store) throw new Error("Wrap the application in SessionProvider before calling useSession()");
  const snapshot = () => store.state;
  return [store, useSyncExternalStore(store.subscribe, snapshot, snapshot)];
}

/** The current session state and its actions. */
export function useSession() {
  const [store, state] = useStore();
  return useMemo(() => Object.freeze({
    ...state,
    login: store.login,
    logout: store.logout,
    check: store.check,
    tokenFor: store.tokenFor,
  }), [store, state]);
}

/** Render children only with a session and otherwise start a login. */
export function RequireSession({ returnPath, children, fallback = null, failed = fallback }) {
  const [store, { status }] = useStore();
  // Navigation during a pending login must not start another one.
  const target = useRef(returnPath);
  target.current = returnPath;
  // A deliberate sign-out leaves this view empty instead of signing in again.
  const admitted = useRef(false);
  if (status === "authenticated") admitted.current = true;
  useEffect(() => {
    if (status === "anonymous" && !admitted.current) store.guard(target.current).catch(() => {});
  }, [store, status]);
  if (status === "authenticated") return children;
  return status === "error" ? failed : fallback;
}

/** Element of the callback route. Calls onReturn once with the local return path. */
export function SessionCallback({ onReturn, fallback = null, failed = fallback }) {
  const [store, { status }] = useStore();
  const notify = useRef(onReturn);
  notify.current = onReturn;
  useEffect(() => {
    let active = true;
    store.start().then(path => { if (active && path !== undefined) notify.current(path); });
    return () => { active = false; };
  }, [store]);
  return status === "error" ? failed : fallback;
}
