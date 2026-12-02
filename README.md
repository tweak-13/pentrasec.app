# PentraSec — website

Static site. HTML, CSS and vanilla JavaScript. No build step, no framework, no external scripts.
Only Google Fonts (Inter Tight, JetBrains Mono) is loaded from outside, with system fallbacks.

## Structure

```
index.html            page markup, SEO metadata, JSON-LD
assets/favicon.svg
css/base.css          tokens, reset, typography, reveal, cursor, reduced motion
css/components.css    navigation, full-screen menu, buttons, badges, form
css/sections.css      hero + aperture, modules, methodology, workspace, research, about, contact, footer
js/config.js          site configuration (contact form endpoint)
js/data.js            demonstration data for the workspace + research topics
js/aperture.js        hero SVG construction and scan animation
js/dashboard.js       intelligence interface (overview, assets, API, findings, remediation)
js/form.js            contact form validation and submission
js/main.js            nav, menu, scroll spy, reveal, cursor, methodology, research accordion
```

## Run locally

Open `index.html` in a browser, or serve the folder: `python3 -m http.server 8080`.

## Enable the contact form

The form validates in the browser but sends nothing until you set an endpoint in `js/config.js`:

```js
formEndpoint: "https://formspree.io/f/your-id"
```

Any service that accepts a JSON POST works (Formspree, Basin, Getform, Web3Forms, or your own route).
Payload: `{ name, email, company, service, message, _subject }`. A 2xx response shows the success state.
Until it is set, a valid submission shows a clear "not connected" message instead of pretending to send.

## Content that needs your input

- Research: no articles are listed because none exist yet. Add dated entries when published.
- Add a canonical URL and Open Graph image to `index.html` once the domain is known.
- Workspace data in `js/data.js` is fictional and labelled as demonstration data.

## Scanner worker (private infrastructure)

The five active engines are packaged in `scanner-worker/`. See [scanner-worker/README.md](scanner-worker/README.md) for the pinned versions, authorisation scope format, container limits and deployment requirements. GitHub Actions builds and publishes the image to `ghcr.io/tweak-13/pentrasec-scanner-worker:main` when scanner-worker files change on `main`.

The image build is not a running worker. A private Linux/container host, private Supabase service-role secret and host-level egress firewall are still required before active assessments can execute. Never add the service-role key to frontend configuration or repository secrets for browser use.
