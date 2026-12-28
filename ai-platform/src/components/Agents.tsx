import { agents } from "@/config/platform";

export function AgentsTable() {
  return (
    <div className="agents-table" role="region" aria-label="Agents and their limits" tabIndex={0}>
      <table>
        <thead>
          <tr>
            <th scope="col">Who</th>
            <th scope="col">Its job</th>
            <th scope="col">Works with</th>
            <th scope="col">Never</th>
          </tr>
        </thead>
        <tbody>
          {agents.map((a) => (
            <tr key={a.name}>
              <th scope="row">{a.name}</th>
              <td>{a.does}</td>
              <td>{a.uses}</td>
              <td>{a.never}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
