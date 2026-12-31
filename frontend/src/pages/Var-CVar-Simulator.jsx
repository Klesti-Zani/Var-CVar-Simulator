import { useEffect, useRef, useState } from 'react'
import StockSearch from '../components/StockSearch'
import logo from '../assets/portfolio/logo-white.png'
import {
  BarChart, Bar, Rectangle, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ReferenceLine
} from 'recharts'

const API = 'http://127.0.0.1:8000'
const percent = (value) => `${(value * 100).toFixed(2)}%`
const amount = (value) => value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const TAIL_COLOR = '#ff6b6b'
const BODY_COLOR = '#5dff67'

const METRICS = [
  { key: 'var', label: 'VaR (log return)', format: percent },
  { key: 'varAmount', label: 'VaR amount', format: amount },
  { key: 'cvar', label: 'CVaR (log return)', format: percent, tail: true },
  { key: 'cvarAmount', label: 'CVaR amount', format: amount, tail: true },
]

function Panel({ title, result, loading, loadingText, emptyText, note, className = '', children }) {
  return (
    <section className={`flex min-w-0 flex-col rounded-lg border border-white/10 bg-[#21222d] p-5 sm:p-6 ${className}`}>
      <h2 className="text-base font-semibold text-white">{title}</h2>
      {loading ? (
        <p role="status" className="mt-4 text-sm text-[#d2d2d2]">{loadingText}</p>
      ) : result ? (
        <>
          <ul className="mt-3 flex flex-wrap gap-1.5 text-[11px] tabular-nums text-[#d2d2d2]">
            <li className="rounded-full border border-white/10 bg-[#2b2d3b] px-2.5 py-1 font-semibold text-white">{result.ticker}</li>
            <li className="rounded-full border border-white/10 bg-[#2b2d3b] px-2.5 py-1">Confidence level: 95%</li>
            <li className="rounded-full border border-white/10 bg-[#2b2d3b] px-2.5 py-1">Initial investment: {amount(result.initialInvestment)}</li>
          </ul>
          <div className="mt-4">{children(result)}</div>
          <p className="mt-auto pt-5 text-xs leading-relaxed text-[#d2d2d2]/60">{note}</p>
        </>
      ) : (
        <p className="mt-4 text-sm text-[#d2d2d2]">{emptyText}</p>
      )}
    </section>
  )
}

function MetricTable({ rowHeader, columns }) {
  return (
    <table className="w-full table-fixed border-collapse text-xs sm:text-sm">
      <thead>
        <tr className="h-9 whitespace-nowrap border-b border-white/10 text-xs text-[#d2d2d2]/60">
          <th scope="col" className={`px-1.5 text-left font-medium sm:px-2.5 ${columns.length === 1 ? 'w-3/5' : 'w-2/5'}`}>{rowHeader}</th>
          {columns.map((column) => (
            <th key={column.name} scope="col" className="px-1.5 text-right font-medium sm:px-2.5">{column.name}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {METRICS.map(({ key, label, format, tail }) => (
          <tr key={key} className={`h-11 border-b border-white/5 ${tail ? 'bg-[#ff6b6b]/10' : ''}`}>
            <th
              scope="row"
              className={`px-1.5 text-left font-medium sm:px-2.5 ${tail ? 'text-white shadow-[inset_2px_0_0_#ff6b6b]' : 'text-[#d2d2d2]'}`}
            >
              {label}
            </th>
            {columns.map((column) => (
              <td
                key={column.name}
                className={`px-1.5 text-right tabular-nums sm:px-2.5 ${tail ? 'text-sm font-semibold text-white sm:text-base' : 'text-[#d2d2d2]'}`}
              >
                {format(column.values[key])}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function BinTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const bin = payload[0].payload
  return (
    <div className="rounded-lg border border-white/10 bg-[#171821] px-3 py-2 text-xs tabular-nums text-[#d2d2d2] shadow-lg">
      <p className="font-semibold text-white">{percent(bin.from)} to {percent(bin.to)}</p>
      <p className="mt-1">Simulations: {bin.count}</p>
      <p className="mt-1" style={{ color: bin.tail ? TAIL_COLOR : BODY_COLOR }}>
        {bin.tail ? 'Tail: at or below the VaR threshold' : 'Outside the tail'}
      </p>
    </div>
  )
}

function MonteCarloChart({ returns, varValue }) {
  if (!returns || returns.length === 0) return null

  // Bin edges are anchored on the VaR threshold, so no bar straddles the VaR line.
  const threshold = -varValue
  const min = Math.min(...returns)
  const max = Math.max(...returns)
  const width = (max - min) / 20 || 0.001
  const first = Math.floor((min - threshold) / width)
  const binCount = Math.max(1, Math.ceil((max - threshold) / width) - first)

  const bins = Array.from({ length: binCount }, (_, index) => {
    const from = threshold + (first + index) * width
    return { from, to: from + width, center: from + width / 2, count: 0, tail: first + index < 0 }
  })

  returns.forEach((value) => {
    const index = Math.ceil((value - threshold) / width) - 1 - first
    bins[Math.min(Math.max(index, 0), binCount - 1)].count += 1
  })

  const start = bins[0].from
  const end = bins[binCount - 1].to
  const step = [0.005, 0.01, 0.02, 0.025, 0.05, 0.1].find((size) => (end - start) / size <= 7) ?? 0.2
  const ticks = []
  for (let k = Math.ceil(start / step); k * step <= end; k += 1) ticks.push(k * step)
  const decimals = Number.isInteger(Math.round(step * 1000) / 10) ? 0 : 1
  const maxCount = Math.max(...bins.map((bin) => bin.count))
  const countStep = [5, 10, 20, 25, 50, 100, 200, 250, 500].find((size) => maxCount / size <= 5) ?? maxCount
  const countTicks = Array.from({ length: Math.ceil(maxCount / countStep) + 1 }, (_, index) => index * countStep)

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-white">Monte Carlo Distribution</h3>
        <ul className="flex gap-3 text-[11px] text-[#d2d2d2]">
          <li className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-[#ff6b6b]" />Tail</li>
          <li className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-[#5dff67]" />Other simulations</li>
        </ul>
      </div>
      <div className="mt-2 h-64 tabular-nums">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={bins} margin={{ top: 22, right: 12, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="#2b2d3b" />
            <XAxis
              dataKey="center"
              type="number"
              domain={[start, end]}
              ticks={ticks}
              tickFormatter={(value) => `${(value * 100).toFixed(decimals)}%`}
              tick={{ fontSize: 11, fill: '#d2d2d2' }}
              tickLine={false}
              axisLine={{ stroke: '#2b2d3b' }}
            />
            <YAxis
              width={34}
              domain={[0, countTicks[countTicks.length - 1]]}
              ticks={countTicks}
              tick={{ fontSize: 11, fill: '#d2d2d2' }}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip content={<BinTooltip />} cursor={{ fill: '#ffffff', fillOpacity: 0.05 }} />
            <Bar
              dataKey="count"
              shape={({ x, y, width, height, payload }) => (
                <Rectangle
                  x={x}
                  y={y}
                  width={width}
                  height={height}
                  radius={[3, 3, 0, 0]}
                  fill={payload.tail ? TAIL_COLOR : BODY_COLOR}
                  fillOpacity={0.7}
                />
              )}
            />
            <ReferenceLine
              x={threshold}
              stroke={TAIL_COLOR}
              strokeWidth={2}
              label={{ value: 'VaR', position: 'top', fill: TAIL_COLOR, fontSize: 11, fontWeight: 600 }}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

export default function VarCVarSimulator() {
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const request = useRef(null)

  useEffect(() => () => request.current?.abort(), [])

  async function analyzeTicker(ticker) {
    const symbol = ticker.trim().toUpperCase()
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setLoading(true)
    setError('')
    setResult(null)
    try {
      const response = await fetch(`${API}/api/asset/${encodeURIComponent(symbol)}/`, {
        signal: controller.signal,
      })
      if (!response.ok) {
        const body = await response.json()
        throw new Error(body.detail || `Request failed (${response.status}).`)
      }
      const data = await response.json()
      if (!controller.signal.aborted) setResult(data)
    } catch (err) {
      if (!controller.signal.aborted) setError(err.message)
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#171821] font-['Inter',-apple-system,'Segoe_UI',sans-serif] text-white">
      <main className="mx-auto flex max-w-[1100px] flex-col gap-4 px-4 py-4 sm:px-6">
        <header className="flex flex-col gap-3 border-b border-white/10 pb-4 md:flex-row md:items-center md:justify-between md:gap-6">
          <div className="flex min-w-0 items-center gap-3">
            <img src={logo} alt="" className="size-10 shrink-0 translate-y-0.5 object-contain" />
            <div className="min-w-0">
              <h1 className="text-lg font-extrabold leading-tight">VaR &amp; CVaR Simulator</h1>
              <p className="text-xs leading-snug text-[#d2d2d2]">Explore historical, parametric and Monte Carlo risk analysis for a stock.</p>
            </div>
          </div>
          <div className="w-full md:w-[360px] md:shrink-0">
            <StockSearch
              onSelect={analyzeTicker}
              placeholder="Enter a ticker (e.g. AAPL)"
              submitLabel="Analyze"
              submitting={loading}
            />
          </div>
        </header>
        {error && <p role="alert" className="text-sm text-[#ff6b6b]">{error}</p>}
        <div className="grid gap-4 lg:grid-cols-12">
          <Panel
            title="Historical VaR & CVaR"
            className="lg:col-span-6"
            result={result}
            loading={loading}
            loadingText="Loading historical data..."
            emptyText="Enter a ticker to calculate historical risk."
            note="Daily log returns over 5 years of financial data. Amounts use the backend's linear approximation."
          >
            {(data) => (
              <MetricTable
                rowHeader="Metric"
                columns={[{
                  name: 'Historical',
                  values: { var: data.histVar, varAmount: data.histVarAmount, cvar: data.histCVar, cvarAmount: data.histCVarAmount },
                }]}
              />
            )}
          </Panel>
          <Panel
            title="Parametric VaR & CVaR"
            className="lg:col-span-6"
            result={result}
            loading={loading}
            loadingText="Loading parametric data..."
            emptyText="Enter a ticker to calculate parametric risk."
            note="Daily log returns, using their historical mean and standard deviation. Student's t has 6 degrees of freedom. Amounts use the backend's linear approximation."
          >
            {(data) => (
              <MetricTable
                rowHeader="Metric"
                columns={[
                  {
                    name: 'Normal',
                    values: { var: data.normalParametricVar, varAmount: data.normalVarAmount, cvar: data.normalParametricCVar, cvarAmount: data.normalCVarAmount },
                  },
                  {
                    name: "Student's t",
                    values: { var: data.tParametricVar, varAmount: data.tVarAmount, cvar: data.tParametricCVar, cvarAmount: data.tCVarAmount },
                  },
                ]}
              />
            )}
          </Panel>
          <Panel
            title="Monte Carlo Simulation"
            className="lg:col-span-12"
            result={result}
            loading={loading}
            loadingText="Loading Monte Carlo data..."
            emptyText="Enter a ticker to calculate Monte Carlo risk."
            note={`${result?.simulated_returns?.length.toLocaleString('en-US')} daily log returns simulated from a normal distribution with the historical mean and standard deviation; results change on every run. Losses are shown as positive values. Amounts use the backend's linear approximation.`}
          >
            {(data) => (
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="lg:col-span-4">
                  <MetricTable
                    rowHeader="Metric"
                    columns={[{
                      name: 'Simulated',
                      values: { var: data.monteCarloVar, varAmount: data.monteCarloVarAmount, cvar: data.monteCarloCVar, cvarAmount: data.monteCarloCVarAmount },
                    }]}
                  />
                </div>
                <div className="min-w-0 lg:col-span-8">
                  <MonteCarloChart returns={data.simulated_returns} varValue={data.monteCarloVar} />
                </div>
              </div>
            )}
          </Panel>
        </div>
      </main>
    </div>
  )
}