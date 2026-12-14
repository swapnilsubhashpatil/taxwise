import { Button } from "../components/Button";
import { Container } from "../components/Layout";

export function CtaStrip() {
  return (
    <Container className="mt-20 md:mt-24 lg:mt-32">
      <aside aria-label="Run a sample case" className="relative flex flex-col gap-6 overflow-hidden rounded-xl bg-frame p-8 md:flex-row md:items-center md:justify-between lg:p-16">
        <div
          aria-hidden
          className="absolute inset-y-0 right-0 w-2/3 [mask-image:linear-gradient(to_left,#000,transparent)]"
          style={{ background: "repeating-linear-gradient(115deg, transparent 0 56px, rgb(232 135 30 / .16) 56px 120px, transparent 120px 150px, rgb(232 135 30 / .08) 150px 190px)" }}
        />
        <div className="relative">
          <p className="body-xl text-ink">Run it on a sample case.</p>
          <p className="mt-2 text-hushed">Synthetic data. Nothing real is filed or paid.</p>
        </div>
        <Button to="/docs/getting-started" kind="dark" size="lg" className="relative self-start md:self-auto">
          Open the setup guide
        </Button>
      </aside>
    </Container>
  );
}
