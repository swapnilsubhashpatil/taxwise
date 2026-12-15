import { useEffect, useState } from "react";
import { TRUEFORGE_URL } from "../data";
import { Icon } from "../icons";
import { Link } from "../router";
import { Anchor, Button } from "./Button";
import { Container } from "./Layout";
import { Wordmark } from "./Wordmark";

const LINKS = [
  { to: "/#flow", label: "How it works" },
  { to: "/#tools", label: "MCP tools" },
  { to: "/#agents", label: "Agents" },
  { to: "/#proof", label: "Benchmarks" },
  { to: "/docs", label: "Tax guide" },
];

const NAV_LINE = 31;

function useNavState() {
  const [state, setState] = useState({ scrolled: false, dark: false });
  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const dark = [...document.querySelectorAll("[data-nav-theme='dark']")].some((node) => {
        const rect = node.getBoundingClientRect();
        return rect.top <= NAV_LINE && rect.bottom >= NAV_LINE;
      });
      setState({ scrolled: window.scrollY > 0, dark });
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);
  return state;
}

export function Nav() {
  const { scrolled, dark } = useNavState();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const surface = dark ? "bg-dark/80 backdrop-blur-[25px] border-white/10 text-white" : scrolled || open ? "bg-white/50 backdrop-blur-[25px] border-ink/5 text-ink" : "border-transparent text-ink";
  const hushed = dark ? "group-hover/nav:text-white/60 hover:text-white!" : "group-hover/nav:text-hushed hover:text-ink!";

  return (
    <header className={`fixed inset-x-0 top-0 z-[300] border-b transition-colors duration-150 ${surface} ${open ? "bg-white!" : ""}`}>
      <Container className="flex h-[62px] items-center justify-between gap-6">
        <div className="flex items-center gap-6">
          <Wordmark dark={dark && !open} />
          <nav aria-label="Main" className="hidden lg:block">
            <ul className="group/nav flex items-center">
              {LINKS.map((link) => (
                <li key={link.to}>
                  <Link to={link.to} className={`inline-flex h-11 items-center rounded-md px-3 text-sm transition-colors duration-[240ms] ease-sine ${hushed}`}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <div className="hidden items-center gap-4 lg:flex">
          <Anchor
            to={TRUEFORGE_URL}
            className={`inline-flex h-[34px] items-center rounded-md px-4 text-sm transition-colors duration-300 ease-standard hover:bg-accent hover:text-ink ${dark ? "bg-white/5 shadow-[inset_0_0_2px_rgba(255,255,255,.6)]" : "bg-transparent"}`}
          >
            TrueForge
          </Anchor>
          <Button to="/docs/sample-cases" size="sm">
            Run a sample case
          </Button>
          <Button to="/docs/getting-started" size="sm" kind={dark ? "light" : "dark"}>
            Setup guide
          </Button>
        </div>
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? "Close menu" : "Open menu"}
          className="inline-flex size-11 items-center justify-center rounded-lg bg-frame text-ink lg:hidden"
        >
          <Icon name={open ? "close" : "menu"} size={18} />
        </button>
      </Container>
      {open && (
        <div id="mobile-menu" className="border-t border-line bg-white lg:hidden" onClickCapture={(event) => (event.target as HTMLElement).closest("a") && setOpen(false)}>
          <Container className="flex flex-col pt-2 pb-6">
            <ul className="divide-y divide-line">
              {LINKS.map((link) => (
                <li key={link.to}>
                  <Link to={link.to} className="flex h-14 items-center text-lg text-ink">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mt-4 grid gap-2">
              <Button to="/docs/sample-cases" size="lg">
                Run a sample case
              </Button>
              <Button to="/docs/getting-started" size="lg" kind="dark">
                Setup guide
              </Button>
            </div>
          </Container>
        </div>
      )}
    </header>
  );
}
