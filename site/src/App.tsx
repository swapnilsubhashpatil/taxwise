import { useEffect } from "react";
import { Page } from "./components/Page";
import { Docs } from "./docs/Docs";
import { usePath } from "./router";
import { CtaStrip } from "./sections/CtaStrip";
import { Documents } from "./sections/Documents";
import { Faq } from "./sections/Faq";
import { Hero } from "./sections/Hero";
import { Notices } from "./sections/Notices";
import { Platform } from "./sections/Platform";
import { Results } from "./sections/Results";
import { Rows } from "./sections/Rows";
import { Scene } from "./sections/Scene";
import { Steps } from "./sections/Steps";
import { Try } from "./sections/Try";

function Landing() {
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (hash) document.getElementById(hash)?.scrollIntoView();
  }, []);

  return (
    <Page title="Taxwise: Tax notice? Know what to do.">
      <Hero />
      <Documents />
      <Platform />
      <Scene />
      <Steps />
      <Rows />
      <CtaStrip />
      <Results />
      <Notices />
      <Faq />
      <Try />
    </Page>
  );
}

export function App() {
  const path = usePath();
  return path.startsWith("/docs") ? <Docs path={path} /> : <Landing />;
}
