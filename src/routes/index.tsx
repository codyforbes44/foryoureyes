import { createFileRoute, Link } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";
import visionDesk from "@/assets/vision-desk.asset.json";

const TITLE = "Sightline — screen settings from your eye prescription";
const DESCRIPTION =
  "Turn your eye prescription and preferred text size into practical display settings for iPhone, iPad, Android, Windows and Mac.";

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
    body: "Try each suggested setting, compare it on your device, and save what feels clearest.",
  },
];

function Index() {
  return (
    <div>
      <section className="vision-cover">
        <img
          src="/vision-desk.jpg"
          data-asset-id={visionDesk.asset_id}
          alt="Prescription glasses beside a smartphone and tablet"
          width="1536"
          height="1024"
          fetchPriority="high"
        />
        <div className="mx-auto max-w-6xl px-5 py-10 sm:px-10">
          <p className="text-sm font-bold uppercase tracking-widest text-primary">
            For your eyes. For your screen.
          </p>
          <h1 className="mt-4 max-w-lg text-5xl sm:text-6xl">Sightline</h1>
          <p className="mt-4 max-w-md text-2xl font-bold">Screen settings for your prescription.</p>
          <p className="mt-3 max-w-md text-lg text-muted-foreground">
            Your prescription, your device, your comfortable text size. Starting settings to make
            everyday reading feel better.
          </p>
          <Button asChild className="mt-7 h-14 px-8 text-lg">
            <Link to="/prescriptions/new">Get my settings</Link>
          </Button>
          <p className="mt-4 max-w-md text-sm text-muted-foreground">
            iPhone & iPad · Android · Windows · Mac
          </p>
        </div>
      </section>
      <div className="mx-auto max-w-3xl px-4">
        <section className="border-t border-border py-10" aria-labelledby="how">
          <h2 id="how" className="text-4xl">
            How it works
          </h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-3">
            {STEPS.map((step, i) => (
              <li key={step.title} className="rounded-lg border border-border bg-card p-5">
                <div className="font-display text-4xl text-primary">{i + 1}</div>
                <h3 className="mt-2 text-lg font-bold">{step.title}</h3>
                <p className="mt-1 text-muted-foreground">{step.body}</p>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}
