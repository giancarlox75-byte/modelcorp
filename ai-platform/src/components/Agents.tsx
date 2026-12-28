import { agents } from "@/config/platform";

export function AgentsTable({ all = false }: { all?: boolean }) {
  return (
    <div className="agents-table" role="region" aria-label="Agents and their limits" tabIndex={0}>
      <table>
        <thead>
          <tr>
            <th scope="col">Agent</th>
            <th scope="col">Its job</th>
            <th scope="col">Can use</th>
            <th scope="col">Must ask before</th>
            <th scope="col">Judged on</th>
          </tr>
        </thead>
        <tbody>
          {agents
            .filter((a) => all || a.first)
            .map((a) => (
              <tr key={a.name}>
                <th scope="row">{a.name}</th>
                <td>{a.does}</td>
                <td>{a.uses}</td>
                <td>{a.asks}</td>
                <td>{a.measured}</td>
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  );
}
