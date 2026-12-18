/**
 * The document shell — this site's, not the framework's.
 *
 * A component like any other, which is why it lives here rather than beside the server: everything
 * it names is in `client/`. The one thing it cannot work out — where the client runtime was
 * compiled to — is handed to it.
 *
 * It is written the way every Remix component is: a setup function that returns a render function,
 * placed as `<Layout title={…}>…</Layout>`. Setup runs once per instance and render runs on every
 * update, so a component that only ever renders on a server still reads like one that does not.
 *
 * The shell's own CSS is right here too, as `css(...)` mixins. The renderer collects the mixins
 * the page rendered and writes them into `<head>`, so nothing below has a class name that has to
 * agree with a file somewhere else.
 *
 * What turns this tree into a response is `context.render`, from the `render({ assets })`
 * middleware in `app.tsx`: the doctype, the content type, and — the part that matters here —
 * `renderToStream` rather than `renderToString`. The runtime turns every internal `<a>` click into
 * a frame navigation and swaps the document only when it finds `<!-- rmx:flush document -->` at the
 * end, which `renderToString` strips; without it the URL changes while the page does not, with no
 * error anywhere. That is what keeps a plain `<a href>` working on a page with islands as well as
 * on one without.
 *
 * The one stylesheet it does link is `static/app.css`: the site's tokens, its document-level defaults,
 * and the `@layer base, rmx, app` statement the whole cascade hangs off. Its position in the head
 * matters — layers rank by where they are first named, and Remix appends its collected styles just
 * before `</head>`, so the link has to come first.
 */

import { css, type Handle, type RemixNode } from "@remix-run/component";

import { NavAuth } from "./islands/nav_auth.tsx";
import { routes } from "./routes.ts";
import { color, contentWidth } from "./tokens.ts";

/** What every page hands the shell. */
export interface LayoutProps {
  title: string;
  description?: string;
  /**
   * The client runtime, for a page that places an island — resolved by the server, because where
   * the bundler put it is a thing only the server knows.
   *
   * Required, and `null` for a page with no islands. It is not optional because forgetting it is
   * exactly the bug that ships a page that renders fine and on which nothing works.
   */
  script: ClientRuntime | null;
  /** Widen the bands past the reading measure — for a page that is a working surface. */
  wide?: boolean;
  children: RemixNode;
}

/** Where the client runtime lives, and what it pulls in behind it. */
export interface ClientRuntime {
  src: string;
  /** The chunks it imports, for `<link rel="modulepreload">`. */
  preloads: readonly string[];
}

/**
 * What every page module exports: a component, plus what the shell needs to frame it.
 *
 * `hydrate` is required rather than optional: an omitted flag is indistinguishable from a page
 * that genuinely ships nothing, and the page still renders.
 *
 * @typeParam Props What the page's component is handed, for a screen a controller fills in.
 */
export interface PageModule<Props = Record<string, never>> {
  default: (handle: Handle<Props>) => () => RemixNode;
  title: string;
  description?: string;
  /** Whether the page places a client entry, so the shell boots the runtime for it. */
  hydrate: boolean;
  /** See {@link LayoutProps.wide}. */
  wide?: boolean;
}

export function Layout(handle: Handle<LayoutProps>) {
  return () => {
    const props = handle.props;

    return (
      <html lang="ja">
        <head>
          <meta charset="utf-8" />
          <meta
            name="viewport"
            content="width=device-width, initial-scale=1, interactive-widget=resizes-content"
          />
          <title>{props.title}</title>
          {props.description
            ? <meta name="description" content={props.description} />
            : null}
          <meta property="og:type" content="website" />
          <meta property="og:title" content={props.title} />
          {props.description
            ? <meta property="og:description" content={props.description} />
            : null}
          <link rel="stylesheet" href="/static/app.css" />
          <link rel="icon" type="image/svg+xml" href="/static/favicon.svg" />
          {(props.script?.preloads ?? []).map((href) => (
            <link key={href} rel="modulepreload" href={href} />
          ))}
        </head>
        <body>
          <Shell wide={props.wide}>{props.children}</Shell>
          {props.script
            ? <script type="module" src={props.script.src}></script>
            : null}
        </body>
      </html>
    );
  };
}

/** Everything inside `<body>`: the header, the page, and the footer. */
export function Shell(
  handle: Handle<{ children: RemixNode; wide?: boolean }>,
) {
  return () => {
    const wide = handle.props.wide ? "true" : undefined;
    return (
      <>
        <header data-wide={wide} mix={[bandStyle, headerStyle]}>
          <a mix={brandStyle} href={routes.home.href()}>Task Tree</a>
          <nav mix={navStyle}>
            <a href={routes.home.href()}>Home</a>
            <NavAuth myHref={routes.my.href()} />
          </nav>
        </header>
        <main data-wide={wide} mix={[bandStyle, mainStyle]}>
          {handle.props.children}
        </main>
        <footer data-wide={wide} mix={[bandStyle, footerStyle]}>
          <p>
            Built with <a href="https://remix.run">Remix v3</a> on{" "}
            <a href="https://workers.cloudflare.com">Cloudflare Workers</a>.
          </p>
        </footer>
      </>
    );
  };
}

// --- styles -----------------------------------------------------------------

/**
 * The measure the header, the main column and the footer all share.
 *
 * A stylesheet would say this with a grouped selector; here each band composes it, because `mix`
 * takes an array and the classes stack in the order they are listed.
 */
const bandStyle = css({
  width: "100%",
  maxWidth: contentWidth,
  marginInline: "auto",
  paddingInline: "1.25rem",
  '&[data-wide="true"]': { maxWidth: "76rem" },
});

const headerStyle = css({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "1rem",
  flexWrap: "wrap",
  paddingBlock: "1.25rem",
  borderBottom: `1px solid ${color.border}`,
});

const brandStyle = css({
  fontWeight: 700,
  fontSize: "1.1rem",
  textDecoration: "none",
  color: color.fg,
});

const navStyle = css({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: "1rem",
});

const mainStyle = css({
  paddingBlock: "2rem 3rem",
});

const footerStyle = css({
  paddingBlock: "1.5rem",
  borderTop: `1px solid ${color.border}`,
  color: color.muted,
  fontSize: "0.9rem",
});
