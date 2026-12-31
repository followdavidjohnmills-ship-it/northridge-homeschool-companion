import { cpSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join, resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// VITE_BRAND=own makes the standalone app: its own name and icon, legal pages, offline support and
// security headers. Without it the build is the Northridge preview, unchanged.
function standalone() {
  let out
  return {
    name: 'standalone', apply: 'build',
    configResolved(c) { out = resolve(c.root, c.build.outDir) },
    transformIndexHtml(html) { return html.replaceAll('Northridge Homeschool Companion', 'Homeschool Companion').replace('#16324e', '#16465c').replace('content="Companion"', 'content="Homeschool"').replace('</head>', '  <meta name="description" content="A homeschool planner for the whole family: lessons, chores, books and rewards, with any curriculum" />\n  </head>') },
    closeBundle() {
      const contact = process.env.VITE_SUPPORT_EMAIL || ''
      for (const f of readdirSync('brand/own')) {
        if (f.endsWith('.html')) writeFileSync(join(out, f), readFileSync(join('brand/own', f), 'utf8').replaceAll('{{CONTACT}}', contact))
        else cpSync(join('brand/own', f), join(out, f))
      }
      const lesson = process.env.VITE_LESSON_API ? ` ${new URL(process.env.VITE_LESSON_API).origin}` : ''
      const csp = `default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self' data:; connect-src 'self' blob: data:${lesson}; worker-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'`
      writeFileSync(join(out, '_headers'), `/*\n${process.env.VITE_TESTING ? '  X-Robots-Tag: noindex, nofollow\n' : ''}  Content-Security-Policy: ${csp}\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  Permissions-Policy: camera=(self), microphone=(), geolocation=()\n  Strict-Transport-Security: max-age=31536000\n/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n/sw.js\n  Cache-Control: no-cache\n`)
      const files = ['./', './icon.svg', './icon-180.png', './paige.jpg', './manifest.webmanifest', ...readdirSync(join(out, 'assets')).filter((f) => /\.(js|css)$/.test(f) || /latin-(wght|400|700)-normal.*woff2$/.test(f)).map((f) => `./assets/${f}`)]
      const v = createHash('sha256').update(files.join() + readFileSync(join(out, 'index.html'))).digest('hex').slice(0, 12)
      writeFileSync(join(out, 'sw.js'), readFileSync('brand/sw.js', 'utf8').replace('__VERSION__', v).replace('__FILES__', JSON.stringify(files)))
    },
  }
}

// Relative base so the same build works on GitHub Pages, Cloudflare or inside an iPhone app wrapper.
export default defineConfig({ base: './', plugins: [react(), ...(process.env.VITE_BRAND === 'own' ? [standalone()] : [])] })
