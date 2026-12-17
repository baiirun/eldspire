import { HeadContent, Link, Outlet, Scripts, createRootRoute } from "@tanstack/solid-router";
import { HydrationScript } from "solid-js/web";
import appCss from "../styles.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Voidspire" },
      {
        name: "description",
        content: "Rules and character generator for Voidspire, a game of blue-collar space horror and trade.",
      },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Alegreya:ital,wght@0,400;0,500;0,700;0,800;1,400;1,500;1,700&display=swap",
      },
      { rel: "stylesheet", href: appCss },
    ],
  }),
  component: RootComponent,
  notFoundComponent: () => (
    <section class="page-column page-intro">
      <h1>Page not found</h1>
      <p><Link to="/">Return home</Link></p>
    </section>
  ),
});

function RootComponent() {
  return (
    <html lang="en">
      <head>
        <HydrationScript />
        <HeadContent />
      </head>
      <body>
        <div class="site-shell">
          <header class="site-header">
            <Link class="site-name" to="/">Voidspire</Link>
            <nav class="site-nav" aria-label="Primary navigation">
              <Link to="/rules">Rules</Link>
              <Link to="/generator">Character Generator</Link>
              <Link to="/characters">Characters</Link>
            </nav>
          </header>
          <main class="site-main"><Outlet /></main>
        </div>
        <Scripts />
      </body>
    </html>
  );
}
