import { MotionConfig } from "motion/react";
import { useEffect } from "react";
import { Page } from "./components/Page";
import { Docs } from "./docs/Docs";
import { Models } from "./landing/Models";
import { Agents, Closing, Documents, Figures, Flow, Hero, Proof, Tools } from "./landing/Sections";
import { usePath } from "./router";

function Landing() {
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (hash) document.getElementById(hash)?.scrollIntoView();
  }, []);

  return (
    <Page title="Taxwise: Tax notice? Know what to do.">
      <Hero />
      <Figures />
      <Documents />
      <Flow />
      <Tools />
      <Agents />
      <Proof />
      <Models />
      <Closing />
    </Page>
  );
}

export function App() {
  const path = usePath();
  return <MotionConfig reducedMotion="user">{path.startsWith("/docs") ? <Docs path={path} /> : <Landing />}</MotionConfig>;
}
