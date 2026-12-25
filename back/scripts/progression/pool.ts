/** Répartit des travaux indépendants sur un processus par cœur. */
import { fork } from 'node:child_process'
import { cpus } from 'node:os'

const WORKER_ENV = 'PROGRESSION_WORKER'
const DONE = 'fin'

export const isWorker = (): boolean => process.env[WORKER_ENV] === '1'

/** Côté processus fils : traite les travaux un par un jusqu'au dernier. */
export function serve<Job, Result>(work: (job: Job) => Result): void {
  process.on('message', (job: Job | typeof DONE) => {
    if (job === DONE) {
      process.exit(0)
    }
    process.send?.({ result: work(job as Job) })
  })
  process.send?.({})
}

/** Côté processus principal : relance `file` et lui distribue les travaux. */
export async function distribute<Job extends object, Result>(
  file: string,
  jobs: Job[],
): Promise<Result[]> {
  const queue = [...jobs]
  const results: Result[] = []
  await Promise.all(
    cpus().map(
      () =>
        new Promise<void>((resolve, reject) => {
          const child = fork(file, process.argv.slice(2), {
            env: { ...process.env, [WORKER_ENV]: '1' },
          })
          child.on('message', (message: { result?: Result }) => {
            if (message.result !== undefined) {
              results.push(message.result)
            }
            child.send(queue.shift() ?? DONE)
          })
          child.on('error', reject)
          child.on('exit', (code) =>
            code === 0
              ? resolve()
              : reject(new Error(`Un processus s'est arrêté (code ${code})`)),
          )
        }),
    ),
  )
  return results
}
