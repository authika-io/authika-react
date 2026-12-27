// Compile only.
import { createElement } from "react";
import type { SessionStore } from "@authika/js/store";
import { RequireSession, SessionCallback, SessionProvider, useSession } from "@authika/react";

declare const store: SessionStore;
createElement(SessionProvider, { store }, createElement(RequireSession, { returnPath: "/reports" }, "content"));
createElement(SessionCallback, { onReturn: (path: string) => void path });
const session = useSession();
const subject: string | undefined = session.subject;
void subject;
// @ts-expect-error The state is read-only.
session.status = "authenticated";
// @ts-expect-error A return path is required.
createElement(RequireSession, {});
