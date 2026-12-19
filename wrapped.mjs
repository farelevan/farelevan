import { writeFileSync } from 'node:fs'

const LOGIN = 'farelevan'
const NAME = 'Farel'
const TAGLINE = 'Web2 & Web3 Developer. Turning code & data into real-world solutions.'
const YEAR = new Date().getFullYear()

const INK = '#0F1115'
const LINE = '#262A33'
const PAPER = '#F5F1E8'
const MINT = '#5EEAA0'
const CORAL = '#FF7A5C'
const BUTTER = '#FFD54A'
const SKY = '#9AD8FF'
const VIOLET = '#7A5CFA'
const HEAT = ['#1C1F27', '#1F5C44', '#2A9468', '#40C98A', MINT]
const SANS = `'Inter','Segoe UI',-apple-system,BlinkMacSystemFont,'Helvetica Neue',Arial,sans-serif`
const MONO = `ui-monospace,SFMono-Regular,Menlo,Consolas,'Liberation Mono',monospace`
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const SKIPPED_LANGUAGES = ['Makefile']

const query = `query($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    contributionsCollection(from: $from, to: $to) {
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date weekday contributionCount } }
      }
    }
    repositories(ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC, first: 100) {
      totalCount
      nodes {
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name } } }
      }
    }
  }
}`

const response = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: { authorization: `bearer ${process.env.GH_TOKEN}`, 'content-type': 'application/json' },
  body: JSON.stringify({
    query,
    variables: { login: LOGIN, from: `${YEAR}-01-01T00:00:00Z`, to: new Date().toISOString() },
  }),
})
const { data: { user } } = await response.json()

// ---------- stats ----------
const calendar = user.contributionsCollection.contributionCalendar
const days = calendar.weeks.flatMap((week) => week.contributionDays)
const total = calendar.totalContributions
const activeDays = days.filter((day) => day.contributionCount > 0).length

const months = Array(12).fill(0)
const weekdays = Array(7).fill(0)
let longest = 0
let run = 0
for (const day of days) {
  months[Number(day.date.slice(5, 7)) - 1] += day.contributionCount
  weekdays[day.weekday] += day.contributionCount
  run = day.contributionCount > 0 ? run + 1 : 0
  longest = Math.max(longest, run)
}
const settled = days.at(-1).contributionCount > 0 ? days : days.slice(0, -1)
let current = 0
for (let i = settled.length - 1; i >= 0 && settled[i].contributionCount > 0; i--) current++

const bestMonth = months.indexOf(Math.max(...months))
const bestDay = weekdays.indexOf(Math.max(...weekdays))
const repos = user.repositories

const bytes = new Map()
for (const repo of repos.nodes)
  for (const edge of repo.languages.edges.filter((edge) => !SKIPPED_LANGUAGES.includes(edge.node.name)))
    bytes.set(edge.node.name, bytes.has(edge.node.name) ? bytes.get(edge.node.name) + edge.size : edge.size)
const allBytes = [...bytes.values()].reduce((sum, size) => sum + size, 0)
const languages = [...bytes.entries()]
  .sort((a, b) => b[1] - a[1])
  .slice(0, 5)
  .map(([name, size]) => ({ name, share: size / allBytes }))

// ---------- drawing ----------
const esc = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`
const label = (x, y, text, fill, opacity = 0.65) =>
  `<text x="${x}" y="${y}" font-family="${MONO}" font-size="13" letter-spacing="2" fill="${fill}" fill-opacity="${opacity}">${esc(text.toUpperCase())}</text>`
const big = (x, y, text, fill, size) =>
  `<text x="${x}" y="${y}" font-family="${SANS}" font-size="${size}" font-weight="800" letter-spacing="${-size / 32}" fill="${fill}">${esc(text)}</text>`
const card = (x, y, w, h, fill, body) =>
  `<g transform="translate(${x} ${y})"><rect width="${w}" height="${h}" rx="28" fill="${fill}"${fill === INK ? ` stroke="${LINE}"` : ''}/>${body}</g>`

// hero: the whole year as one heat ribbon
const jan1 = new Date(Date.UTC(YEAR, 0, 1))
const daysInYear = (Date.UTC(YEAR + 1, 0, 1) - jan1) / 864e5
const columns = Math.ceil((daysInYear + jan1.getUTCDay()) / 7)
const pitch = 928 / columns
const cell = pitch * 0.8
const counts = new Map(days.map((day) => [day.date, day.contributionCount]))
const active = days.map((day) => day.contributionCount).filter((count) => count > 0).sort((a, b) => a - b)
const cuts = [0.25, 0.5, 0.75].map((quantile) => active[Math.floor(quantile * active.length)])
const level = (count) => (count > 0 ? 1 + cuts.filter((cut) => count > cut).length : 0)
const ribbon = Array.from({ length: daysInYear }, (_, index) => {
  const date = new Date(jan1.getTime() + index * 864e5).toISOString().slice(0, 10)
  const slot = index + jan1.getUTCDay()
  const count = counts.has(date) ? counts.get(date) : 0
  return `<rect x="${(36 + Math.floor(slot / 7) * pitch).toFixed(1)}" y="${(198 + (slot % 7) * pitch).toFixed(1)}" width="${cell.toFixed(1)}" height="${cell.toFixed(1)}" rx="3" fill="${HEAT[level(count)]}"/>`
}).join('')

const hero = card(0, 0, 1000, 356, INK, `
  ${label(36, 56, `GitHub Wrapped · @${LOGIN}`, PAPER)}
  <text x="36" y="130" font-family="${SANS}" font-size="68" font-weight="800" letter-spacing="-2" fill="${PAPER}">${esc(NAME)}&#8217;s <tspan fill="${MINT}">${YEAR}</tspan> Wrapped</text>
  <text x="36" y="168" font-family="${SANS}" font-size="17" fill="${PAPER}" fill-opacity="0.72">${esc(TAGLINE)}</text>
  ${ribbon}`)

// contributions: month by month
const monthPeak = Math.max(...months)
const bars = months.map((count, month) => {
  const height = Math.max(4, (count / monthPeak) * 128)
  const x = 344 + month * 19.6
  return `<rect x="${x.toFixed(1)}" y="${(196 - height).toFixed(1)}" width="13" height="${height.toFixed(1)}" rx="4" fill="${INK}" fill-opacity="${month === bestMonth ? 1 : 0.3}"/>
  <text x="${(x + 6.5).toFixed(1)}" y="218" text-anchor="middle" font-family="${MONO}" font-size="11" fill="${INK}" fill-opacity="0.6">${MONTHS[month][0]}</text>`
}).join('')

const contributions = card(0, 372, 608, 250, MINT, `
  ${label(32, 50, 'Contributions', INK)}
  ${big(30, 152, total.toLocaleString('en-US'), INK, 108)}
  <text x="32" y="200" font-family="${SANS}" font-size="18" font-weight="600" fill="${INK}" fill-opacity="0.75">${plural(activeDays, 'active day')} in ${YEAR}</text>
  ${bars}`)

const streak = card(624, 372, 376, 250, CORAL, `
  ${label(32, 50, 'Longest streak', INK)}
  ${big(30, 152, longest, INK, 108)}
  <text x="32" y="188" font-family="${SANS}" font-size="20" font-weight="600" fill="${INK}">${longest === 1 ? 'day' : 'days'} in a row</text>
  ${label(32, 222, `Current streak: ${plural(current, 'day')}`, INK)}`)

const month = card(0, 638, 322, 200, SKY, `
  ${label(32, 50, 'Best month', INK)}
  ${big(30, 132, MONTHS[bestMonth], INK, 76)}
  ${label(32, 168, plural(months[bestMonth], 'contribution'), INK)}`)

const weekday = card(339, 638, 322, 200, VIOLET, `
  ${label(32, 50, 'Best day', PAPER, 0.8)}
  ${big(30, 132, WEEKDAYS[bestDay].slice(0, 3), PAPER, 76)}
  ${label(32, 168, `${weekdays[bestDay]} on ${WEEKDAYS[bestDay]}s`, PAPER, 0.8)}`)

const shipped = card(678, 638, 322, 200, BUTTER, `
  ${label(32, 50, 'Public repos', INK)}
  ${big(30, 132, repos.totalCount, INK, 76)}
  ${label(32, 168, `In ${plural(bytes.size, 'language')}`, INK)}`)

// languages: one stacked bar, share of bytes across public repos
const TINTS = [MINT, CORAL, BUTTER, SKY, VIOLET]
let offset = 36
const segments = languages.map((language, index) => {
  const width = language.share * 928
  const segment = `<rect x="${offset.toFixed(1)}" y="64" width="${width.toFixed(1)}" height="22" fill="${TINTS[index]}"/>`
  offset += width
  return segment
}).join('')
const legend = languages.map((language, index) => `
  <circle cx="${42 + index * 186}" cy="117" r="6" fill="${TINTS[index]}"/>
  <text x="${56 + index * 186}" y="122" font-family="${SANS}" font-size="15" font-weight="600" fill="${PAPER}">${esc(language.name)} <tspan fill-opacity="0.55" font-weight="400">${Math.round(language.share * 100)}%</tspan></text>`).join('')

const stack = card(0, 854, 1000, 146, INK, `
  ${label(36, 44, 'Top languages', PAPER)}
  <clipPath id="bar"><rect x="36" y="64" width="928" height="22" rx="11"/></clipPath>
  <g clip-path="url(#bar)"><rect x="36" y="64" width="928" height="22" fill="${LINE}"/>${segments}</g>
  ${legend}`)

writeFileSync(
  'wrapped.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" role="img" aria-label="${esc(NAME)}'s ${YEAR} GitHub Wrapped">${hero}${contributions}${streak}${month}${weekday}${shipped}${stack}</svg>\n`,
)
