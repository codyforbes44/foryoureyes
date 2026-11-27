import { createFileRoute, Link } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";

const TITLE = "Sightline — screen settings from your eye prescription";
const DESCRIPTION =
  "Type in your eye prescription, pick your device, and get the exact text size, zoom and contrast settings to use, with or without your glasses.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const CHART_ROWS = [
  { text: "SEE", size: "text-7xl sm:text-8xl", gap: "tracking-[0.35em]" },
  { text: "YOUR", size: "text-5xl sm:text-6xl", gap: "tracking-[0.35em]" },
  { text: "SCREEN", size: "text-3xl sm:text-4xl", gap: "tracking-[0.4em]" },
  { text: "CLEARLY", size: "text-xl sm:text-2xl", gap: "tracking-[0.45em]" },
  { text: "AT ANY SIZE", size: "text-sm sm:text-base", gap: "tracking-[0.5em]" },
];

const STEPS = [
  {
    title: "Enter your prescription",
    body: "Sphere, cylinder, axis and add for each eye, exactly as written by your optician.",
  },
  {
    title: "Pick your device",
    body: "iPhone, iPad, Android, Windows or Mac, plus the screen size and how far away you hold it.",
  },
  {
    title: "Follow the checklist",
    body: "Each setting, the value to choose, and where to find it. Switch between glasses on and off.",
  },
];

function Index() {
  return (
    <div className="mx-auto max-w-3xl px-4">
      <section className="py-10 sm:py-16">
        <div
          aria-hidden="true"
          className="mx-auto mb-10 max-w-md rounded-2xl border border-border bg-card px-4 py-8 text-center font-bold text-foreground"
        >
          {CHART_ROWS.map((row) => (
            <div key={row.text} className={`${row.size} ${row.gap} mb-3 pl-[0.4em] leading-none last:mb-0`}>
              {row.text}
            </div>
          ))}
        </div>

        <h1 className="text-5xl sm:text-6xl">Screen settings made from your eye prescription</h1>
        <p className="mt-5 max-w-xl text-lg text-muted-foreground">
          Sightline works out how sharp a screen looks to your eyes at the distance you use it, then gives
          you the exact text size, zoom and contrast settings for your device.
        </p>
        <div className="mt-8">
          <Button asChild className="h-14 w-full px-8 text-lg sm:w-auto">
            <Link to="/prescriptions/new">Get my settings</Link>
          </Button>
        </div>
      </section>

      <section className="border-t border-border py-10" aria-labelledby="how">
        <h2 id="how" className="text-4xl">
          How it works
        </h2>
        <ol className="mt-6 grid gap-4 sm:grid-cols-3">
          {STEPS.map((step, i) => (
            <li key={step.title} className="rounded-xl border border-border bg-card p-5">
              <div className="font-display text-4xl text-primary">{i + 1}</div>
              <h3 className="mt-2 text-lg font-bold">{step.title}</h3>
              <p className="mt-1 text-muted-foreground">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
