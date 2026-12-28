import { stages } from "@/config/money";
import type { Contact } from "@/lib/platform/business";
import { saveContact } from "@/lib/platform/business-actions";
import { Form, Submit } from "./Forms";

export function ContactForm({ c }: { c?: Contact }) {
  return (
    <Form action={saveContact} className="stack">
      {c && <input type="hidden" name="id" value={c.id} />}
      <div className="pair">
        <div className="field">
          <label htmlFor="name">Name</label>
          <input id="name" name="name" required maxLength={120} defaultValue={c?.name} />
        </div>
        <div className="field">
          <label htmlFor="company">Company</label>
          <input id="company" name="company" maxLength={120} defaultValue={c?.company} />
        </div>
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" maxLength={254} defaultValue={c?.email} />
        </div>
        <div className="field">
          <label htmlFor="phone">Phone</label>
          <input id="phone" name="phone" type="tel" maxLength={60} defaultValue={c?.phone} />
        </div>
        <div className="field">
          <label htmlFor="stage">Kind</label>
          <select id="stage" name="stage" defaultValue={c?.stage ?? "lead"}>
            {Object.entries(stages).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="next_contact_on">Get back to them on</label>
          <input id="next_contact_on" name="next_contact_on" type="date" defaultValue={c?.next_contact_on ?? ""} />
        </div>
      </div>
      <div className="field">
        <label htmlFor="address">Address</label>
        <textarea id="address" name="address" rows={2} maxLength={400} defaultValue={c?.address} />
      </div>
      <div className="field">
        <label htmlFor="notes">Notes</label>
        <textarea id="notes" name="notes" rows={5} maxLength={8000} defaultValue={c?.notes} />
      </div>
      <Submit kind="solid">Save</Submit>
    </Form>
  );
}
