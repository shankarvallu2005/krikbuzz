import { useQuery } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { getDevArchitecture } from '../services/api';
import { formatClock } from '../utils/format';

function MetricTile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="kb-card-compact">
      <div className="text-[13px] font-medium text-muted">{label}</div>
      <div className="mt-1 text-[28px] font-bold tabular-nums text-ink dark:text-white">{value}</div>
      {sub && <div className="mt-1 text-[13px] text-muted">{sub}</div>}
    </div>
  );
}

export function DevArchitecturePage({ embedded = false }: { embedded?: boolean }) {
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['dev-architecture', 'demo'],
    queryFn: () => getDevArchitecture('demo'),
    refetchInterval: 2000,
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          {embedded ? (
            <h2 className="text-[20px] font-bold text-ink dark:text-white">Architecture Telemetry</h2>
          ) : (
            <h1 className="text-[28px] font-bold text-ink dark:text-white">Architecture Telemetry</h1>
          )}
          <p className="mt-1 text-[15px] text-muted">
            Read-only view of sockets, sequence numbers, analytics engines, simulator status, and API health.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refetch()}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-[13px] font-semibold text-ink hover:bg-slate-50 dark:border-slate-700 dark:bg-surface dark:text-white"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {isLoading && <div className="text-[15px] text-muted">Loading telemetry...</div>}
      {error && (
        <div className="rounded-[16px] border border-red-200 bg-red-50 px-5 py-3 text-[14px] text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          Could not load `/api/dev/architecture`. Make sure the backend server is running.
        </div>
      )}

      {data && (
        <>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <MetricTile
              label="Socket Connections"
              value={String(data.sockets.total)}
              sub={`Socket.IO: ${data.sockets.socketIo} · Raw /ws: ${data.sockets.rawWs}`}
            />
            <MetricTile
              label="Current Sequence"
              value={`#${data.currentSeq}`}
              sub={`Replay: ${data.replayStatus} (${data.sockets.replaying} replaying)`}
            />
            <MetricTile
              label="Simulator Status"
              value={data.simulator.running ? 'Running' : 'Idle'}
              sub={
                data.simulator.lastTickAt
                  ? `Last tick: ${formatClock(data.simulator.lastTickAt)}`
                  : 'Waiting for first tick'
              }
            />
            <MetricTile
              label="API Health"
              value={data.apiHealth.toUpperCase()}
              sub={`Connected users: ${data.sockets.connectedUsers}`}
            />
          </div>

          <section className="kb-card">
            <h2 className="mb-4 text-[20px] font-bold text-ink dark:text-white">System Architecture</h2>
            <div className="grid gap-3 md:grid-cols-5">
              {[
                { title: 'React Client', desc: 'REST + Socket.IO\nSports UI' },
                { title: 'BallHub', desc: 'Raw /ws + Socket.IO\nSeq replay & buffer' },
                { title: 'Simulator Job', desc: '1 ball / 3s\nAuthoritative persist' },
                { title: 'Analytics Engines', desc: 'Momentum · Pressure\nPrediction · Timeline' },
                { title: 'MongoDB + Groq', desc: 'Persisted balls\nGrounded AI insights' },
              ].map((node) => (
                <div
                  key={node.title}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center dark:border-slate-700 dark:bg-slate-800/60"
                >
                  <div className="text-[14px] font-bold text-ink dark:text-white">{node.title}</div>
                  <div className="mt-1 whitespace-pre-line text-[12px] text-muted">{node.desc}</div>
                </div>
              ))}
            </div>
          </section>

          <div className="grid gap-5 lg:grid-cols-3">
            <section className="kb-card-compact">
              <h2 className="mb-2 text-[16px] font-bold text-ink dark:text-white">Momentum Engine</h2>
              <pre className="kb-scroll max-h-64 overflow-auto rounded-xl bg-slate-50 p-3 text-[12px] text-slate-800 dark:bg-slate-900 dark:text-slate-200">
                {JSON.stringify(data.momentum, null, 2)}
              </pre>
            </section>
            <section className="kb-card-compact">
              <h2 className="mb-2 text-[16px] font-bold text-ink dark:text-white">Pressure Engine</h2>
              <pre className="kb-scroll max-h-64 overflow-auto rounded-xl bg-slate-50 p-3 text-[12px] text-slate-800 dark:bg-slate-900 dark:text-slate-200">
                {JSON.stringify(data.pressure, null, 2)}
              </pre>
            </section>
            <section className="kb-card-compact">
              <h2 className="mb-2 text-[16px] font-bold text-ink dark:text-white">Win Predictor Inputs</h2>
              <pre className="kb-scroll max-h-64 overflow-auto rounded-xl bg-slate-50 p-3 text-[12px] text-slate-800 dark:bg-slate-900 dark:text-slate-200">
                {JSON.stringify(
                  { winProbability: data.winProbability, inputs: data.winPredictorInputs },
                  null,
                  2,
                )}
              </pre>
            </section>
          </div>

          <section className="kb-card">
            <h2 className="mb-3 text-[20px] font-bold text-ink dark:text-white">Recent Socket Events</h2>
            {data.recentSocketEvents.length === 0 ? (
              <p className="text-[14px] text-muted">No socket events recorded yet.</p>
            ) : (
              <div className="kb-scroll max-h-64 overflow-auto">
                <table className="w-full text-left text-[13px]">
                  <thead className="border-b border-slate-200 text-muted dark:border-slate-700">
                    <tr>
                      <th className="py-2 pr-3">Event</th>
                      <th className="py-2 pr-3">Match</th>
                      <th className="py-2 pr-3">Seq</th>
                      <th className="py-2">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-ink dark:divide-slate-800 dark:text-slate-200">
                    {data.recentSocketEvents.map((ev) => (
                      <tr key={`${ev.timestamp}-${ev.event}-${ev.matchId}-${ev.seq ?? 'none'}`}>
                        <td className="py-2 pr-3 font-mono">{ev.event}</td>
                        <td className="py-2 pr-3">{ev.matchId}</td>
                        <td className="py-2 pr-3 tabular-nums">{ev.seq ?? '—'}</td>
                        <td className="py-2 text-muted">{formatClock(ev.timestamp)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
