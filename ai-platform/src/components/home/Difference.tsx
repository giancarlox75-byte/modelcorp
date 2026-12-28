const rows: [string, string][] = [
  ["Wait for the right question", "Starts with a finding you didn't ask for"],
  ["Often keep each conversation separate", "Keeps one connected picture of the business"],
  ["Give information for you to act on", "Prepares the work, then waits for your yes"],
  ["Leave you to run the steps in other tools", "Works through the tools you already use"],
  ["End when the answer arrives", "Comes back later to see if it worked"],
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
              <th scope="col">The ModelCorp design</th>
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
        <p className="difference-note">AI products are changing quickly, and some now do several of these things. This describes what we&rsquo;re building toward, not what others can&rsquo;t do.</p>
      </div>
    </section>
  );
}
