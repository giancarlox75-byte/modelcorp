import { connectors, isOpen } from "@/config/connectors";
import { disconnect, setPermission, connect } from "@/lib/platform/actions";
import { db, must } from "@/lib/platform/db";
import { canConnect } from "@/lib/platform/connectable";
import { mcpUrl } from "@/lib/platform/mcp";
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

/** Connected apps, and the ones that can be added. Used in setup and on the Connections page. */
export async function Connect({ accountId, owner, admin }: { accountId: string; owner: boolean; admin: boolean }) {
  const rows = await must(db().from("connections").select("id, kind, app, name, url, status, permission, last_error").eq("account_id", accountId).order("created_at"));
  const open = connectors.filter((c) => canConnect(c, admin) && !rows.some((r) => r.status === "connected" && r.kind === c.kind && (c.kind === "oauth" ? r.app === c.id : r.url === (c.url ? mcpUrl(c) : null))));
  return (
    <>
      {rows.length > 0 && (
        <ul className="conns">
          {rows.map((r) => (
            <li key={r.id}>
              <div>
                <b>{r.name}</b>
                <span className="status">
                  <i className={`mark mark-${r.status === "connected" ? "available" : r.status === "pending" ? "planned" : "vision"}`} aria-hidden />
                  {r.status === "connected" ? "Connected" : r.status === "pending" ? "Sign-in not finished" : r.last_error}
                </span>
              </div>
              {owner && (
                <div className="conn-actions">
                  {r.status === "connected" &&
                    (r.kind !== "mcp" && r.permission === "read" ? (
                      <span className="small">Read only.{!connectors.find((c) => c.id === r.app)?.readOnly && " To allow changes, disconnect and connect again."}</span>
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
              )}
            </li>
          ))}
        </ul>
      )}
      {owner ? (
        <>
          <ul className="conns">
            {open.map((c) => (
              <li key={c.id}>
                <div>
                  <b>{c.name}</b>
                  <span>{c.about}</span>
                  {!isOpen(c) && <span className="small">Only admins see this until you switch it on for customers.</span>}
                  <ul>
                    {c.can.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                </div>
                <Form action={connect} className="conn-actions">
                  <input type="hidden" name="connector" value={c.id} />
                  {c.id === "shopify" && (
                    <div className="field">
                      <label htmlFor="shop">Your store&rsquo;s address</label>
                      <input id="shop" name="shop" required maxLength={200} placeholder="my-store.myshopify.com" autoCapitalize="none" spellCheck={false} />
                    </div>
                  )}
                  {c.readOnly ? <span className="small">Read only.</span> : <Choice id={c.id} />}
                  <Submit wait="Connecting">{`Connect ${c.name}`}</Submit>
                </Form>
              </li>
            ))}
          </ul>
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
