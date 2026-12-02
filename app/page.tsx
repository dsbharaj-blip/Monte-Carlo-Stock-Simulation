'use client'

import { useMemo, useState } from 'react'
import { Activity, ArrowDownRight, ArrowUpRight, BarChart3, ChevronDown, CircleHelp, Play, RotateCcw, SlidersHorizontal, Sparkles } from 'lucide-react'

type Inputs = { initial: number; years: number; annual: number; returnRate: number; volatility: number; runs: number }
type Path = number[]

function gaussian() {
  const u = Math.max(Math.random(), 1e-10)
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random())
}

function simulate(input: Inputs) {
  const paths: Path[] = []
  const finals: number[] = []
  for (let run = 0; run < input.runs; run++) {
    let value = input.initial
    const path = [value]
    for (let year = 0; year < input.years; year++) {
      const annualReturn = input.returnRate / 100 + (input.volatility / 100) * gaussian()
      value = Math.max(0, value * (1 + annualReturn) + input.annual)
      path.push(value)
    }
    paths.push(path)
    finals.push(value)
  }
  finals.sort((a, b) => a - b)
  const percentile = (p: number) => finals[Math.floor((finals.length - 1) * p)]
  return { paths, p10: percentile(.1), p50: percentile(.5), p90: percentile(.9), positive: finals.filter(x => x >= input.initial + input.annual * input.years).length / finals.length * 100 }
}

const money = (value: number, compact = false) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0, notation: compact && value >= 1000000 ? 'compact' : 'standard' }).format(value)

function OutcomeChart({ paths, years, initial }: { paths: Path[]; years: number; initial: number }) {
  const width = 760, height = 290, left = 58, right = 18, top = 18, bottom = 34
  const samples = paths.map(path => path.map((value, year) => ({ value, year })))
  const bands = Array.from({ length: years + 1 }, (_, year) => {
    const vals = samples.map(path => path[year].value).sort((a, b) => a - b)
    return { year, low: vals[Math.floor((vals.length - 1) * .1)], mid: vals[Math.floor((vals.length - 1) * .5)], high: vals[Math.floor((vals.length - 1) * .9)] }
  })
  const maxValue = Math.max(...bands.map(point => point.high), initial) * 1.08
  const x = (year: number) => left + year / years * (width - left - right)
  const y = (value: number) => top + (1 - value / maxValue) * (height - top - bottom)
  const line = (key: 'low' | 'mid' | 'high') => bands.map((point, i) => `${i ? 'L' : 'M'}${x(point.year)},${y(point[key])}`).join(' ')
  const area = `${bands.map((point, i) => `${i ? 'L' : 'M'}${x(point.year)},${y(point.high)}`).join(' ')} ${[...bands].reverse().map(point => `L${x(point.year)},${y(point.low)}`).join(' ')} Z`
  const formatAxis = (value: number) => value >= 1e6 ? `$${(value / 1e6).toFixed(1)}m` : `$${Math.round(value / 1000)}k`
  return <div className="chart-wrap"><svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Monte Carlo projection showing the 10th to 90th percentile range over ${years} years`} className="outcome-chart">
    {[0, .25, .5, .75, 1].map((fraction, i) => { const value = maxValue * fraction; const yy = y(value); return <g key={i}><line x1={left} x2={width - right} y1={yy} y2={yy} className="grid-line"/><text x={left - 10} y={yy + 4} textAnchor="end" className="axis-label">{formatAxis(value)}</text></g> })}
    <path d={area} className="range-area" />
    {samples.filter((_, i) => i % 8 === 0).map((path, i) => <path key={i} d={path.map((point, j) => `${j ? 'L' : 'M'}${x(point.year)},${y(point.value)}`).join(' ')} className="sample-path" />)}
    <path d={line('mid')} className="median-path" />
    {Array.from({ length: Math.min(years + 1, 6) }, (_, i) => { const yr = Math.round(i * years / Math.min(years, 5)); return <text key={i} x={x(yr)} y={height - 8} textAnchor="middle" className="axis-label">{yr === 0 ? 'Today' : `Year ${yr}`}</text> })}
  </svg><div className="chart-key"><span><i className="key-median"/>Median outcome</span><span><i className="key-range"/>10th–90th percentile</span><span><i className="key-path"/>Sample paths</span></div></div>
}

function NumberField({ label, value, onChange, prefix, suffix, min, max, step }: { label: string; value: number; onChange: (value: number) => void; prefix?: string; suffix?: string; min: number; max: number; step: number }) {
  return <label className="field"><span>{label}</span><span className="input-shell">{prefix && <span className="input-affix">{prefix}</span>}<input type="number" value={value} min={min} max={max} step={step} onChange={e => onChange(Math.min(max, Math.max(min, Number(e.target.value))))}/>{suffix && <span className="input-affix">{suffix}</span>}</span></label>
}

export default function Page() {
  const [input, setInput] = useState<Inputs>({ initial: 25000, years: 20, annual: 6000, returnRate: 7, volatility: 16, runs: 1000 })
  const [runId, setRunId] = useState(0)
  const result = useMemo(() => simulate(input), [input, runId])
  const update = (key: keyof Inputs) => (value: number) => setInput(previous => ({ ...previous, [key]: value }))
  const totalContributed = input.initial + input.annual * input.years
  return <main className="app-shell">
    <aside className="sidebar"><div className="brand"><div className="brand-mark"><Activity size={19}/></div><span>pathwise</span></div><div className="nav-label">WORKSPACE</div><a className="nav-item active"><BarChart3 size={17}/> Projection lab</a><div className="sidebar-note"><div className="note-icon"><Sparkles size={15}/></div><strong>Explore the range</strong><p>Markets are uncertain. See how different outcomes could unfold.</p></div><div className="sidebar-bottom"><span className="status-dot"/>Simulation ready<span className="sidebar-version">v1.0</span></div></aside>
    <section className="main-area"><header className="topbar"><div className="breadcrumb">Workspace <span>/</span> <strong>Projection lab</strong></div><button className="help-button" aria-label="About this simulation"><CircleHelp size={17}/><span>How it works</span></button></header>
      <div className="page-content"><div className="heading-row"><div><div className="eyebrow"><span className="eyebrow-dot"/>MONTE CARLO SIMULATOR</div><h1>See what the future <em>could</em> hold.</h1><p className="subtitle">Explore a range of potential portfolio outcomes—not a prediction.</p></div><button className="run-button" onClick={() => setRunId(value => value + 1)}><Play size={15} fill="currentColor"/> Run simulation</button></div>
        <div className="main-grid"><div className="results-column"><section className="panel chart-panel"><div className="panel-heading"><div><h2>Portfolio projection</h2><p>{input.runs.toLocaleString()} possible market paths over {input.years} years</p></div><button className="select-pill" onClick={() => setRunId(value => value + 1)}><RotateCcw size={13}/> Re-run</button></div><div className="hero-value-row"><div><span className="metric-label">MEDIAN PORTFOLIO VALUE</span><div className="hero-value">{money(result.p50, true)}</div></div><div className="chance-pill"><ArrowUpRight size={14}/>{result.positive.toFixed(0)}% above contributions</div></div><OutcomeChart paths={result.paths} years={input.years} initial={input.initial}/><p className="chart-caption">Each path represents one plausible outcome. The shaded area contains the middle 80% of simulated outcomes.</p></section>
          <div className="stat-grid"><article className="panel stat-card"><div className="stat-top"><span>Lower range · 10th percentile</span><span className="stat-icon down"><ArrowDownRight size={15}/></span></div><strong>{money(result.p10, true)}</strong><p>1 in 10 simulated outcomes fell below this</p></article><article className="panel stat-card"><div className="stat-top"><span>Upper range · 90th percentile</span><span className="stat-icon up"><ArrowUpRight size={15}/></span></div><strong>{money(result.p90, true)}</strong><p>1 in 10 simulated outcomes exceeded this</p></article><article className="panel stat-card contributed"><div className="stat-top"><span>Total contributions</span><span className="stat-icon neutral"><BarChart3 size={14}/></span></div><strong>{money(totalContributed, true)}</strong><p>Starting balance + regular investments</p></article></div>
          <div className="disclaimer"><CircleHelp size={15}/><span><strong>Illustrative, not financial advice.</strong> Simulations use normally distributed annual returns and assume constant average return and volatility. Real markets may behave differently.</span></div>
        </div>
        <aside className="panel assumptions"><div className="assumptions-heading"><div className="settings-icon"><SlidersHorizontal size={16}/></div><div><h2>Assumptions</h2><p>Adjust your scenario</p></div><ChevronDown size={15} className="collapse-icon"/></div><div className="field-group"><NumberField label="Starting investment" value={input.initial} onChange={update('initial')} prefix="$" min={0} max={10000000} step={1000}/><NumberField label="Monthly contribution" value={Math.round(input.annual / 12)} onChange={value => update('annual')(value * 12)} prefix="$" min={0} max={100000} step={100}/><NumberField label="Time horizon" value={input.years} onChange={update('years')} suffix="years" min={1} max={50} step={1}/></div><div className="section-rule"/><div className="assumption-section-title">MARKET ASSUMPTIONS</div><div className="field-group market-fields"><NumberField label="Average annual return" value={input.returnRate} onChange={update('returnRate')} suffix="%" min={-20} max={30} step={0.5}/><NumberField label="Annual volatility" value={input.volatility} onChange={update('volatility')} suffix="%" min={0} max={80} step={0.5}/></div><div className="section-rule"/><div className="sim-detail"><div><span>Simulation runs</span><span className="detail-value">{input.runs.toLocaleString()}</span></div><input aria-label="Number of simulation runs" type="range" min={250} max={5000} step={250} value={input.runs} onChange={e => update('runs')(Number(e.target.value))}/><div className="range-labels"><span>250</span><span>5,000</span></div></div><button className="assumption-run" onClick={() => setRunId(value => value + 1)}><Play size={14} fill="currentColor"/> Update projection</button><p className="assumption-footnote">Changing assumptions updates the simulation automatically.</p></aside></div>
        <footer className="page-footer"><span>Pathwise <span className="footer-sep">·</span> A tool for exploring uncertainty</span><span>Not investment advice</span></footer>
      </div>
    </section>
  </main>
}
