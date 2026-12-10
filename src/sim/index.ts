import type { Sim } from './Simulate'
import topk from './topk'

// Problems with an interactive simulation (ADR-0019). The rest keep the code-ordering puzzle for now.
// oxlint-disable-next-line typescript/no-explicit-any -- each simulation has its own state and input types
export const sims: Record<string, Sim<any, any>> = {
  'top-k-frequent-elements': topk,
}
