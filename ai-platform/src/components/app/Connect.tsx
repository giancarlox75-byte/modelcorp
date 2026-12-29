import { Logo } from "@/components/Logo";
import { connectors, isOpen, later } from "@/config/connectors";
import { disconnect, setPermission, connect } from "@/lib/platform/actions";
import { db, must } from "@/lib/platform/db";
import { canConnect } from "@/lib/platform/connectable";
import { mcpUrl } from "@/lib/platform/mcp";
import { AppGrid } from "./AppGrid";
import { Hub } from "./Hub";
import { Confirm, Form, Submit } from "./Forms";

const Choice = ({ id, value = "ask" }: { id: string; value?: string }) => (
  <fieldset className="pick">
    <legend className="sr">What ModelCorp may do</legend>
    <label>
      <input type="radio" name="permission" value="read" defaultChecked={value === "read"} id={`${id}-read`} />
      <span>Read only</span>
    </label>
    <label>
      <input type="radio" name="permission" value="ask" defaultChecked={value !== "read"} id={`${id}-ask`} />
      <span>Ask before every change</span>
    </label>
  </fieldset>
);

const kinds: Record<string, string> = { connected: "available", pending: "planned", error: "vision" };

/** Connected apps, and the ones that can be added. Used in setup and, with the picture, on the Connections page. */
export async function Connect({ accountId, owner, admin, full }: { accountId: string; owner: boolean; admin: boolean; full?: boolean }) {
  const rows = await must(db().from("connections").select("id, kind, app, name, url, status, permission, last_error").eq("account_id", accountId).order("created_at"));
  const known = (r: (typeof rows)[number]) => connectors.find((c) => r.kind === c.kind && (c.kind === "oauth" ? r.app === c.id : r.url === (c.url ? mcpUrl(c) : null)));
  const on = new Set(rows.filter((r) => r.status === "connected").map((r) => known(r)?.id));
  const open = connectors.filter((c) => canConnect(c, admin) && !on.has(c.id));
  const soon = [...connectors.filter((c) => !canConnect(c, admin) && !on.has(c.id)), ...later];
  return (
    <>
      {full && <Hub apps={[...connectors.filter((c) => on.has(c.id)), ...open, ...soon].map((c) => ({ id: c.id, on: on.has(c.id) }))} />}
      {rows.length > 0 && (
        <>
          {full && <h2>Your apps</h2>}
          <ul className="conns">
            {rows.map((r) => {
              const c = known(r);
              const fixed = r.kind !== "mcp" && r.permission === "read";
              return (
                <li key={r.id} data-on={r.status === "connected" || undefined}>
                  <div className="conn-head">
                    {c ? <Logo id={c.id} /> : <span className="logo logo-own" aria-hidden>{[...r.name][0]?.toUpperCase()}</span>}
                    <div>
                      <b>{r.name}</b>
                      <span className="status">
                        <i className={`mark mark-${kinds[r.status]}`} aria-hidden />
                        {r.status === "connected" ? "Connected" : r.status === "pending" ? "Sign-in not finished" : r.last_error}
                      </span>
                    </div>
                  </div>
                  {r.status === "connected" && <p>{r.permission === "read" ? "Read only." : "Asks you before every change."}</p>}
                  {owner && (
                    <details>
                      <summary>Manage</summary>
                      <div className="conn-actions">
                        {r.status === "connected" &&
                          (fixed ? (
                            !c?.readOnly && <span className="small">To allow changes, disconnect and connect again.</span>
                          ) : (
                            <form action={setPermission}>
                              <input type="hidden" name="id" value={r.id} />
                              <Choice id={r.id} value={r.permission} />
                              <Submit>Save</Submit>
                            </form>
                          ))}
                        <Confirm action={disconnect} fields={{ id: r.id }} sure={`Disconnect ${r.name}? Its saved sign-in is deleted.`}>
                          Disconnect
                        </Confirm>
                      </div>
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
      {owner ? (
        <>
          {full && <h2>Add an app</h2>}
          <AppGrid
            items={[
              ...open.map((c) => ({
                id: c.id,
                group: c.group,
                words: `${c.name} ${c.group} ${c.about}`,
                card: (
                  <>
                    <div className="conn-head">
                      <Logo id={c.id} />
                      <div>
                        <b>{c.name}</b>
                        <span>{c.group}</span>
                      </div>
                    </div>
                    <p>{c.about}</p>
                    {!isOpen(c) && <p className="conn-admin">Only admins see this until you switch it on for customers.</p>}
                    <Form action={connect} className="conn-add">
                      <input type="hidden" name="connector" value={c.id} />
                      <details>
                        <summary>What it can do</summary>
                        <ul>
                          {c.can.map((x) => (
                            <li key={x}>{x}</li>
                          ))}
                        </ul>
                        {c.readOnly ? <span className="small">Read only. It can&rsquo;t change anything.</span> : <Choice id={c.id} />}
                      </details>
                      {c.id === "shopify" && (
                        <div className="field">
                          <label htmlFor="shop">Your store&rsquo;s address</label>
                          <input id="shop" name="shop" required maxLength={200} placeholder="my-store.myshopify.com" autoCapitalize="none" spellCheck={false} />
                        </div>
                      )}
                      <Submit wait="Connecting">
                        Connect <span className="sr">{c.name}</span>
                      </Submit>
                    </Form>
                  </>
                ),
              })),
              ...(full ? soon : []).map((c) => ({
                id: c.id,
                group: c.group,
                words: `${c.name} ${c.group} ${c.about}`,
                card: (
                  <div className="conn-soon">
                    <div className="conn-head">
                      <Logo id={c.id} />
                      <div>
                        <b>{c.name}</b>
                        <span>{c.group}</span>
                      </div>
                    </div>
                    <p>{c.about}</p>
                    <span className="status">
                      <i className="mark mark-planned" aria-hidden /> Not available yet
                    </span>
                  </div>
                ),
              })),
            ]}
          />
          <details className="custom">
            <summary>Connect another app by its MCP address</summary>
            <p>Many services publish an address that AI tools can connect to, called an MCP server. Only add ones you trust: they receive what ModelCorp sends them. Everything they do waits for your approval, even reading.</p>
            <Form action={connect} className="stack">
              <div className="field">
                <label htmlFor="c-name">Name</label>
                <input id="c-name" name="name" required maxLength={40} />
              </div>
              <div className="field">
                <label htmlFor="c-url">Address</label>
                <input id="c-url" name="url" type="url" required maxLength={500} placeholder="https://" />
              </div>
              <div className="field">
                <label htmlFor="c-token">Access token (only if the service gave you one)</label>
                <input id="c-token" name="token" type="password" autoComplete="off" maxLength={4000} />
              </div>
              <Choice id="custom" />
              <Submit wait="Connecting">Connect</Submit>
            </Form>
          </details>
        </>
      ) : (
        <p className="empty">Only the workspace owner can add or change connections.</p>
      )}
    </>
  );
}

export const connectResult: Record<string, string> = { connected: "Connected. ModelCorp can use it from your next message.", error: "The sign-in didn't finish, so nothing new is connected. Try again." };
