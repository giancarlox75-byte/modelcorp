const rows: [string, string][] = [
  ["Stop at the answer", "Carries on until the work is done"],
  ["Often start from nothing each time", "Remembers your business, goals and projects"],
  ["Leave you copying between tabs", "Works inside the apps you connect"],
  ["Tie you to one AI company", "Built to run on several, behind one chat"],
  ["Wait for you to come back", "Repeats the routines you approve"],
];

export function Difference() {
  return (
    <section className="difference">
      <div className="wrap">
        <h2>Not another AI chatbot. A platform built to get things done.</h2>
        <table>
          <thead>
            <tr>
              <th scope="col">Traditional AI tools</th>
              <th scope="col">ModelCorp</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([a, b]) => (
              <tr key={a}>
                <td>{a}</td>
                <td>{b}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="difference-end">ModelCorp focuses on outcomes, not just answers.</p>
        <p className="difference-note">AI products are changing quickly, and some now do several of these things. This describes how ModelCorp works, not what others can&rsquo;t do.</p>
      </div>
    </section>
  );
}
