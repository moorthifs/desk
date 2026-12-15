# taxexpertindia.com — static site

Premium dark redesign (Dec 2026): near-black background, orange accent with a soft glow,
Sora headings and Inter body text. One shared stylesheet (`assets/css/style.css`) styles
every page; the premium layer is at the end of that file.

## What changed
- New home page (`index.html`) built from the approved design.
- All pages: new colours and fonts, pill buttons, rounded cards.
- Branch cities removed everywhere (site says "100% online across India").
- CSS/JS cache tag bumped to `?v=20261215p` so visitors get the new look straight away.

## Deploying (GoDaddy cPanel)
Upload the files in this folder to `public_html`, overwriting the old ones.
Server-side files that are NOT in this folder stay as they are on the server:
`contact.php` (call-back form), the payment backend used by `payment.html`, and `/staff`.
