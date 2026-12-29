"use client";

import Markdown from "react-markdown";
import gfm from "remark-gfm";

/** Model output as text. Pictures are left out: loading one from an address the AI wrote could leak what it has read. */
export function Md({ children }: { children: string }) {
  return (
    <div className="md">
      <Markdown
        remarkPlugins={[gfm]}
        components={{
          img: ({ alt }) => <>{alt}</>,
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer nofollow">
              {children}
            </a>
          ),
          table: ({ children }) => (
            <div className="md-table" tabIndex={0} role="region" aria-label="Table">
              <table>{children}</table>
            </div>
          ),
          h1: ({ children }) => <h2>{children}</h2>,
        }}
      >
        {children}
      </Markdown>
    </div>
  );
}
