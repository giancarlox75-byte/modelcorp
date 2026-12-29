"use client";

import { useState, type ReactNode } from "react";

type Item = { id: string; group: string; words: string; card: ReactNode };

/** The apps that can be added, with a search box and a button for each kind. */
export function AppGrid({ items }: { items: Item[] }) {
  const [group, setGroup] = useState("All");
  const [search, setSearch] = useState("");
  const words = search.trim().toLowerCase();
  const shown = (i: Item) => (words ? i.words.toLowerCase().includes(words) : group === "All" || i.group === group);
  const count = items.filter(shown).length;
  return (
    <>
      <div className="app-find">
        <input type="search" aria-label="Search apps" placeholder="Search apps" value={search} onChange={(e) => setSearch(e.target.value)} />
        <div role="group" aria-label="Kind of app">
          {["All", ...new Set(items.map((i) => i.group))].map((g) => (
            <button key={g} type="button" aria-pressed={!words && group === g} onClick={() => (setGroup(g), setSearch(""))}>
              {g}
            </button>
          ))}
        </div>
      </div>
      <p className="sr" role="status">
        {count} {count === 1 ? "app" : "apps"}
      </p>
      <ul className="conns">
        {items.map((i) => (
          <li key={i.id} hidden={!shown(i)}>
            {i.card}
          </li>
        ))}
      </ul>
      {count === 0 && <p className="empty">No app by that name yet. If it supports MCP, you can add it by its address below.</p>}
    </>
  );
}
