import {
  type ChargedState,
  type CircuitContext,
  type ConstructorContext,
  type ContractState,
  createCircuitContext,
  createConstructorContext,
  sampleContractAddress,
} from "@midnight-ntwrk/compact-runtime";

type CircuitFn<PS> = (
  context: CircuitContext<PS>,
  ...args: never[]
) => { result: unknown; context: CircuitContext<PS> };

/** What every compiled contract looks like to the simulator. */
type CompiledContract<PS> = {
  circuits: Record<string, CircuitFn<PS>>;
  initialState(
    context: ConstructorContext<PS>,
    ...args: never[]
  ): { currentContractState: ContractState; currentPrivateState: PS };
};

export type Rest<F> = F extends (first: never, ...rest: infer A) => unknown ? A : never;

/**
 * Runs a compiled contract locally, without a network or proofs.
 * Each call threads the ledger state and private state into the next one.
 */
export class Simulator<PS, C extends CompiledContract<PS>> {
  readonly address = sampleContractAddress();
  /** Current ledger state; pass it to the contract's `ledger()` to read it. */
  state: ChargedState;
  privateState: PS;
  /** Block time, in seconds, seen by the next call. */
  time = 0;

  private constructor(
    readonly contract: C,
    private coinPublicKey: string,
    init: { currentContractState: ContractState; currentPrivateState: PS },
  ) {
    this.state = init.currentContractState.data;
    this.privateState = init.currentPrivateState;
  }

  static deploy<PS, C extends CompiledContract<PS>>(
    contract: C,
    privateState: PS,
    ...args: Rest<C["initialState"]>
  ): Simulator<PS, C> {
    const coinPublicKey = "00".repeat(32);
    const init = contract.initialState(
      createConstructorContext(privateState, coinPublicKey),
      ...(args as unknown as never[]),
    );
    return new Simulator<PS, C>(contract, coinPublicKey, init);
  }

  /** Acts as a different user from now on: a new coin public key and private state. */
  as(coinPublicKey: string, privateState: PS): this {
    this.coinPublicKey = coinPublicKey;
    this.privateState = privateState;
    return this;
  }

  call<K extends keyof C["circuits"] & string>(
    circuit: K,
    ...args: Rest<C["circuits"][K]>
  ): ReturnType<C["circuits"][K]>["result"] {
    const context = createCircuitContext<PS>(
      this.address,
      this.coinPublicKey,
      this.state,
      this.privateState,
      undefined,
      undefined,
      this.time,
    );
    const fn = this.contract.circuits[circuit] as CircuitFn<PS>;
    const out = fn(context, ...(args as unknown as never[]));
    this.state = out.context.currentQueryContext.state;
    this.privateState = out.context.currentPrivateState;
    return out.result as ReturnType<C["circuits"][K]>["result"];
  }
}
