import type { ReactElement, ReactNode } from "react";
import type { SessionState, SessionStore } from "@authika/js/store";

export interface SessionValue extends SessionState,
  Pick<SessionStore, "login" | "logout" | "check" | "tokenFor"> {}

export function SessionProvider(props: { store: SessionStore; children?: ReactNode }): ReactElement;
export function useSession(): Readonly<SessionValue>;
export function RequireSession(props: {
  /** Local path to open after the login. */
  returnPath: string;
  children?: ReactNode;
  /** Shown while loading and while leaving for the login. */
  fallback?: ReactNode;
  /** Shown after a failed sign-in. Offer a retry through login(). */
  failed?: ReactNode;
}): ReactNode;
export function SessionCallback(props: {
  onReturn(path: string): void;
  fallback?: ReactNode;
  failed?: ReactNode;
}): ReactNode;
