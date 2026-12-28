"use client";

import { PageHead } from "@/components/Page";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <PageHead title="This page didn't load." intro="Something went wrong on our side. Trying again often fixes it.">
      <div className="btns">
        <button type="button" className="btn btn-solid" onClick={reset}>
          Try again
        </button>
      </div>
    </PageHead>
  );
}
