import { memo, useCallback, useDeferredValue, useMemo, useState } from 'react'
import {
  compareEliminators,
  DEFAULT_INPUTS,
  dryAirMassFlowFromVelocity,
  solveTower,
  velocityFromDryAirMassFlow,
  type EliminatorComparisonRow,
  type SolveIssue,
  type TowerInputs,
} from './lib/model'
import { SELECTIONS, type SelectionId } from './lib/eliminators'
import { clampToLimit, INPUT_LIMITS } from './lib/input-limits'
import type { StageId } from './lib/stages'
import StagePanel from './components/StagePanel'
import StageList from './components/StageList'
import TowerGraphic from './components/TowerGraphic'
import StageResults from './components/StageResults'
import ScenarioFile from './components/ScenarioFile'

/** Stable empty result for the stages that show no comparison. */
const NO_COMPARISON: EliminatorComparisonRow[] = []

// The deferred update for the graphs renders App a second time with the same
// numbers; these two panels skip that render.
const OutputList = memo(StageList)
const ValuesTable = memo(StageResults)

/** The stage where each warning is caused and can be fixed. */
const ISSUE_STAGE: Record<SolveIssue['code'], StageId> = {
  'flow-input-invalid': 'plume',
  'ruiz-pressure-extrapolation': 'droplets',
  'ruiz-collection-extrapolation': 'droplets',
  'recovery-temperature-limited': 'recovery',
  'no-condensation-depth': 'recovery',
  'cycles-invalid': 'recovery',
}

export default function App() {
  const [inputs, setInputs] = useState<TowerInputs>(DEFAULT_INPUTS)
  const [selectedStage, setSelectedStage] = useState<StageId>('plume')
  const results = useMemo(() => solveTower(inputs), [inputs])

  // The graphs and the comparison tables (seven extra solves) use deferred
  // copies: React draws the sliders and numbers first, then the graphs when
  // the browser is free, so dragging a slider stays smooth.
  const graphInputs = useDeferredValue(inputs)
  const graphResults = useDeferredValue(results)
  // Only two places show the comparison: the fan table, and the A-F table on
  // stage 2. The Custom switch replaces that table with the editor, so the
  // seven solves are not needed while the custom bars are dragged. The gate
  // reads the live eliminator, not the deferred one, so the table is never
  // empty for a frame after Custom is switched off. Which eliminator is
  // selected does not change the rows (compareEliminators sets its own), so
  // every input except eliminatorId is a dependency.
  const showsComparison =
    selectedStage === 'fan' ||
    (selectedStage === 'droplets' && inputs.eliminatorId !== 'custom')
  const { eliminatorId: _selected, ...comparedInputs } = graphInputs
  const comparison = useMemo(
    () => (showsComparison ? compareEliminators(graphInputs, SELECTIONS) : NO_COMPARISON),
    [showsComparison, ...Object.values(comparedInputs)],
  )

  const patch = useCallback(
    (p: Partial<TowerInputs>) => setInputs((prev) => ({ ...prev, ...p })),
    [],
  )
  const selectEliminator = useCallback(
    (id: SelectionId) => patch({ eliminatorId: id }),
    [patch],
  )
  const reset = () => setInputs(DEFAULT_INPUTS)
  const dryAirMassFlowAtVelocity = (velocity: number) =>
    dryAirMassFlowFromVelocity(results.plume.rho, inputs.flowArea, velocity, results.plume.omega)
  const setDryAirMassFlow = (dryAirMassFlow: number) =>
    patch({
      // The mass-flow field rounds to 0.1 kg/s, so keep u_pl in its range.
      plumeVelocity: clampToLimit(
        velocityFromDryAirMassFlow(
          dryAirMassFlow,
          results.plume.rho,
          inputs.flowArea,
          results.plume.omega,
        ),
        INPUT_LIMITS.plumeVelocity,
      ),
    })
  const visibleIssues = results.issues.filter((issue) => !issue.code.startsWith('ruiz-'))
  const firstWarning = visibleIssues.find((issue) => issue.severity === 'warning')

  const warningCounts = useMemo(() => {
    const counts: Record<StageId, number> = { plume: 0, drift: 0, droplets: 0, fan: 0, recovery: 0 }
    for (const issue of results.issues) counts[ISSUE_STAGE[issue.code]] += 1
    return counts
  }, [results.issues])

  // One stage is open at a time. When the stage area is scrolled away,
  // opening a stage brings its top back into view.
  const goTo = useCallback((id: StageId) => {
    setSelectedStage(id)
    const area = document.getElementById('stage-area')
    if (area && area.getBoundingClientRect().top < 0) {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      area.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
    }
  }, [])

  return (
    <div className="app side-layout">
      <aside className="sheet" aria-label="Cooling-tower process">
        <div className="sheet-head">
          <div className="brand">
            <h1>Plume Water Recovery</h1>
          </div>
          <ScenarioFile results={results} onLoad={setInputs} onReset={reset} />
        </div>
        {firstWarning && (
          <div className="header-warning" role="alert">
            <strong>{firstWarning.title}</strong>
            <span>{firstWarning.message}</span>
          </div>
        )}
        <div className="tower-explorer">
          <TowerGraphic r={results} selected={selectedStage} onSelect={goTo} />
        </div>
        <OutputList r={results} selected={selectedStage} warnings={warningCounts} />
      </aside>

      <div className="content">
        <div className="stage-stack" id="stage-area">
          {[selectedStage].map((id) => (
            <StagePanel
              key={id}
              stage={id}
              inputs={inputs}
              r={results}
              graphInputs={graphInputs}
              graphResults={graphResults}
              comparison={comparison}
              dryAirMassFlowMin={dryAirMassFlowAtVelocity(INPUT_LIMITS.plumeVelocity.min)}
              dryAirMassFlowMax={dryAirMassFlowAtVelocity(INPUT_LIMITS.plumeVelocity.max)}
              onChange={patch}
              onDryAirMassFlowChange={setDryAirMassFlow}
              onSelectEliminator={selectEliminator}
            />
          ))}
        </div>
        <main className="main">
          <ValuesTable r={results} selected={selectedStage} onSelect={goTo} />
        </main>
      </div>
    </div>
  )
}
