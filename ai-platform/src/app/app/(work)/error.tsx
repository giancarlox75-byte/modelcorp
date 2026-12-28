"use client";

export default function AppError({ reset }: { reset: () => void }) {
  return (
    <div className="app-page">
      <h1>This page didn&rsquo;t load.</h1>
      <p className="lead">Your work is saved. Try again, and if it keeps happening, tell us in Settings.</p>
      <button type="button" className="btn btn-solid btn-sm" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
