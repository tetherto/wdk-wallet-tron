/** @interface */
export interface IWalletAccountReadOnlyTron extends IWalletAccountReadOnly {
    /**
     * The type of blockchain the account interacts with (e.g., 'evm', 'bitcoin', 'solana').
     *
     * @type {'tron'}
     */
    get blockchainType(): "tron";
    /**
     * Returns true if the account also includes signing operations.
     *
     * @returns {this is IWalletAccountTron} True if the account also includes signing operations.
     */
    isFullAccount(): this is IWalletAccountTron;
    /**
     * Returns the remaining amount of a TRC-20 token that a spender is allowed to spend on behalf of the account.
     *
     * @param {string} tokenAddress - The smart contract address of the token.
     * @param {string} spender - The spender's address.
     * @returns {Promise<bigint>} The allowance (in base unit).
     * @throws {ProviderRequiredError} If the wallet is not connected to tron web.
     */
    getAllowance(tokenAddress: string, spender: string): Promise<bigint>;
    /**
     * Returns a transaction's receipt.
     *
     * @deprecated Use {@link getTransaction} instead, which returns a normalized, finality-based receipt. The raw tron receipt remains available on its `receipt` property.
     * @param {string} hash - The transaction's hash.
     * @returns {Promise<TronTransactionReceipt | null>} The receipt, or null if the transaction has not been included in a block yet.
     * @throws {ValueError} If the hash is not valid.
     * @throws {ProviderRequiredError} If the method requires a provider.
     * @throws {ProviderError} If the provider fails to fetch the transaction's receipt.
     */
    getTransactionReceipt(hash: string): Promise<TronTransactionReceipt | null>;
    /**
     * Returns a normalized, finality-based receipt for a transaction.
     *
     * @param {string} hash - The transaction's hash.
     * @returns {Promise<TransactionReceipt & TronTransactionDetails>} The normalized receipt.
     * @throws {ValueError} If the hash is not a valid identifier.
     * @throws {NoSuchElementError} If no transaction has been found for the given hash.
     * @throws {ProviderRequiredError} If the method requires a provider.
     * @throws {ProviderError} If the provider fails to fetch the transaction.
     */
    getTransaction(hash: string): Promise<TransactionReceipt & TronTransactionDetails>;
    /**
     * Blocks until a transaction reaches a terminal state (the requested finality target or `dropped`), or times out.
     *
     * @param {string} hash - The transaction's hash.
     * @param {WaitForTransactionOptions} [options] - The wait options.
     * @returns {Promise<TransactionReceipt & TronTransactionDetails>} The terminal receipt: the finality target reached (inspect `success` to tell success from revert), or `dropped`.
     * @throws {ValueError} If the hash is not a valid identifier.
     * @throws {ProviderRequiredError} If the method requires a provider.
     * @throws {ProviderError} If the provider fails to fetch the transaction.
     * @throws {TimeoutError} If the operation times out.
     */
    waitForTransaction(hash: string, options?: WaitForTransactionOptions): Promise<TransactionReceipt & TronTransactionDetails>;
    /**
     * Quotes the costs of a send transaction operation.
     *
     * @param {TronTransaction} tx - The transaction.
     * @returns {Promise<Omit<TransactionResult, 'hash'> & TronActivationFee>} The transaction's quotes.
     * @throws {ValueError} If the transaction is not valid.
     * @throws {ProviderRequiredError} If the method requires a provider.
     * @throws {ProviderError} If the provider fails to estimate the costs of the transaction.
     * @throws {TransactionError} If the transaction fails with an error.
     */
    quoteSendTransaction(tx: TronTransaction): Promise<Omit<TransactionResult, "hash"> & TronActivationFee>;
    /**
     * Quotes the costs of a TRC-20 transfer operation.
     *
     * @param {TransferOptions} options - The transfer's options.
     * @returns {Promise<Omit<TransferResult, 'hash'>>} The transfer's quotes.
     * @throws {ValueError} If the transfer options are not valid.
     * @throws {InvalidTokenError} If the token is not a valid TRC-20 token's address.
     * @throws {ProviderRequiredError} If the method requires a provider.
     * @throws {ProviderError} If the provider fails to estimate the costs of the transfer.
     * @throws {TransferError} If the transfer fails with an error.
     */
    quoteTransfer(options: TransferOptions): Promise<Omit<TransferResult, "hash">>;
}
/** @implements {IWalletAccountReadOnlyTron} */
export default class WalletAccountReadOnlyTron extends WalletAccountReadOnly implements IWalletAccountReadOnlyTron {
    /**
     * Creates a new tron read-only wallet account.
     *
     * @param {string} address - The account's address.
     * @param {Omit<TronWalletConfig, 'transferMaxFee' | 'transactionMaxFee'>} [config] - The configuration object.
     */
    constructor(address: string, config?: Omit<TronWalletConfig, "transferMaxFee" | "transactionMaxFee">);
    /**
     * Verifies a message's signature.
     *
     * @param {string} message - The original message.
     * @param {string} signature - The signature to verify (hex-encoded).
     * @returns {Promise<boolean>} True if the signature is valid.
     */
    verify(message: string, signature: string): Promise<boolean>;
    /**
     * Returns the account's tronix balance.
     *
     * @returns {Promise<bigint>} The tronix balance (in suns).
     * @throws {ProviderRequiredError} If the wallet is not connected to tron web.
     */
    getBalance(): Promise<bigint>;
    /**
     * Returns the account balance for a specific token.
     *
     * @param {string} tokenAddress - The smart contract address of the token.
     * @returns {Promise<bigint>} The token balance (in base unit).
     * @throws {ProviderRequiredError} If the wallet is not connected to tron web.
     */
    getTokenBalance(tokenAddress: string): Promise<bigint>;
    /**
     * Returns the remaining amount of a TRC-20 token that a spender is allowed to spend
     * on behalf of the account.
     *
     * @param {string} tokenAddress - The smart contract address of the token.
     * @param {string} spender - The spender's address.
     * @returns {Promise<bigint>} The allowance (in base unit).
     * @throws {ProviderRequiredError} If the wallet is not connected to tron web.
     */
    getAllowance(tokenAddress: string, spender: string): Promise<bigint>;
    /**
     * Quotes the costs of a send transaction operation.
     *
     * @param {TronTransaction} tx - The transaction.
     * @returns {Promise<Omit<TransactionResult, 'hash'> & TronActivationFee>} The transaction's quotes.
     * @throws {ProviderRequiredError} If the wallet is not connected to tron web.
     * @throws {AssertionError} If the node's latest block is too far ahead of the device clock.
     */
    quoteSendTransaction(tx: TronTransaction): Promise<Omit<TransactionResult, "hash"> & TronActivationFee>;
    /**
     * Quotes the costs of TRC-20 transfer operation.
     * TRC-20 transfers do not incur an account activation fee.
     * The quoted fee is net of the account's staked energy; `transfer` checks the maximum transfer fee
     * against the transfer's energy at full price.
     *
     * @param {TransferOptions} options - The transfer's options.
     * @returns {Promise<Omit<TransferResult, 'hash'>>} The transfer's quotes.
     * @throws {ProviderRequiredError} If the wallet is not connected to tron web.
     * @throws {TransferError} If the account's token balance is below the transfer amount.
     */
    quoteTransfer(options: TransferOptions): Promise<Omit<TransferResult, "hash">>;
    /**
     * Returns a transaction's receipt.
     *
     * @deprecated Use {@link getTransaction} instead, which returns a normalized, finality-based receipt. The raw tron receipt remains available on its `receipt` property.
     * @param {string} hash - The transaction's hash.
     * @returns {Promise<TronTransactionReceipt | null>} The receipt, or null if the transaction has not been included in a block yet.
     * @throws {ProviderRequiredError} If the wallet is not connected to tron web.
     */
    getTransactionReceipt(hash: string): Promise<TronTransactionReceipt | null>;
    /**
     * Returns a normalized, finality-based receipt for a transaction.
     *
     * A transaction included in a block is `confirmed`; once its block has been
     * solidified (irreversible) it becomes `final`.
     *
     * @param {string} hash - The transaction's hash.
     * @returns {Promise<TransactionReceipt & TronTransactionDetails>} The normalized receipt.
     * @throws {ValueError} If the hash is not a valid transaction id.
     * @throws {NoSuchElementError} If no transaction has been found for the given hash.
     * @throws {ProviderRequiredError} If the wallet is not connected to tron web.
     */
    getTransaction(hash: string): Promise<TransactionReceipt & TronTransactionDetails>;
    /**
     * Blocks until a transaction reaches a terminal state (the requested finality target or `dropped`), or times out.
     *
     * @param {string} hash - The transaction's hash.
     * @param {WaitForTransactionOptions} [options] - The wait options.
     * @returns {Promise<TransactionReceipt & TronTransactionDetails>} The terminal receipt: the finality target reached (inspect `success` to tell success from revert), or `dropped`.
     * @throws {TimeoutError} If the target is not reached before the timeout.
     */
    waitForTransaction(hash: string, options?: WaitForTransactionOptions): Promise<TransactionReceipt & TronTransactionDetails>;
    /**
     * The default time budget for {@link waitForTransaction}, in milliseconds, applied when the caller doesn't provide a
     * `timeout`. On tron it is 90 seconds, which covers block inclusion and solidification.
     *
     * @type {number}
     */
    get defaultWaitTimeout(): number;
    /**
     * Initializes the tron web provider with optional failover support.
     *
     * @param {Omit<TronWalletConfig, 'transferMaxFee' | 'transactionMaxFee'>} config - The read-only wallet account configuration.
     * @returns {TronWeb | undefined} The initialized tron web provider.
     */
    static initializeProvider(config: Omit<TronWalletConfig, "transferMaxFee" | "transactionMaxFee">): TronWeb | undefined;
    /**
     * The read-only wallet account configuration.
     *
     * @protected
     * @type {Omit<TronWalletConfig, "transferMaxFee" | "transactionMaxFee">}
     */
    protected _config: Omit<TronWalletConfig, "transferMaxFee" | "transactionMaxFee">;
    /**
     * The tron web client.
     *
     * @protected
     * @type {TronWeb | undefined}
     */
    protected _tronWeb: TronWeb | undefined;
    /**
     * The account's configuration.
     *
     * @type {Readonly<Omit<TronWalletConfig, 'transferMaxFee' | 'transactionMaxFee'>>}
     */
    get config(): Readonly<Omit<TronWalletConfig, "transferMaxFee" | "transactionMaxFee">>;
    /**
     * The type of blockchain the account interacts with (e.g., 'evm', 'bitcoin', 'solana').
     *
     * @type {'tron'}
     */
    get blockchainType(): "tron";
    /**
     * The provider the account uses to interact with the network. Undefined if the account isn't connected to any provider.
     *
     * @type {TronWeb | undefined}
     */
    get provider(): TronWeb | undefined;
    /**
     * Returns true if the account also includes signing operations.
     *
     * @returns {this is WalletAccountTron} True if the account also includes signing operations.
     */
    isFullAccount(): this is WalletAccountTron;
    /**
     * Returns whether a transaction is an already-built tron web transaction
     * (as returned by `tronWeb.transactionBuilder.*`).
     *
     * @protected
     * @param {TronTransaction} tx - The transaction.
     * @returns {boolean} True if the transaction is a pre-built tron web transaction.
     */
    protected static _isPrebuiltTransaction(tx: TronTransaction): boolean;
    /**
     * Returns whether a transaction is a smart contract call descriptor.
     *
     * @protected
     * @param {TronTransaction} tx - The transaction.
     * @returns {boolean} True if the transaction is a smart contract call.
     */
    protected static _isSmartContractCall(tx: TronTransaction): boolean;
    /**
     * Builds an unsigned tron web transaction from the given transaction.
     *
     * @protected
     * @param {TronTransaction} tx - The transaction.
     * @returns {Promise<Transaction>} The unsigned tron web transaction.
     * @throws {Error} If the transaction is invalid.
     * @throws {AssertionError} If the node's latest block is too far ahead of the device clock.
     */
    protected _buildTransaction(tx: TronTransaction): Promise<Transaction>;
    /**
     * Returns the reference block and validity window for a new transaction. The reference block is the node's latest
     * block, and the transaction expires one minute after that block's time.
     *
     * @protected
     * @returns {Promise<Partial<Transaction['raw_data']>>} The block header to build the transaction with.
     * @throws {AssertionError} If the node's latest block is too far ahead of the device clock.
     */
    protected _getBlockHeader(): Promise<Partial<Transaction["raw_data"]>>;
    /**
     * Quotes the fee of an already-built tron web transaction. The fee is derived from
     * the transaction's contract type, so this works for every kind of transaction:
     * - bandwidth: applies to every transaction (derived from its serialized size);
     * - energy: only smart contract execution (`TriggerSmartContract`) consumes it;
     * - activation: only native value transfers to a not-yet-activated recipient.
     *
     * @protected
     * @param {Transaction} transaction - The unsigned tron web transaction.
     * @returns {Promise<Omit<TransactionResult, 'hash'> & TronActivationFee>} The transaction's quotes.
     */
    protected _quoteTransaction(transaction: Transaction): Promise<Omit<TransactionResult, "hash"> & TronActivationFee>;
    /**
     * Returns whether a transaction is a native value transfer to a not-yet-activated
     * recipient account (which incurs the account activation fee).
     *
     * @protected
     * @param {string | undefined} type - The transaction's contract type.
     * @param {{ to_address?: string }} value - The transaction's contract parameter value.
     * @returns {Promise<boolean>} True if the transfer activates a new account.
     */
    protected _isActivatingTransfer(type: string | undefined, value: {
        to_address?: string;
    }): Promise<boolean>;
    /**
     * Estimates the energy cost of a smart contract call by re-simulating it from the
     * built transaction's raw call data.
     *
     * @protected
     * @param {EstimateEnergyCostValue} value - The `TriggerSmartContract` parameter value.
     * @returns {Promise<bigint>} The energy cost in SUN.
     */
    protected _estimateEnergyCost(value: EstimateEnergyCostValue): Promise<bigint>;
    /**
     * Computes the energy fee (in SUN) needed beyond the account's available staked energy.
     *
     * @protected
     * @param {number} energyUsed - The energy consumed by the call.
     * @param {number} energyPrice - The energy price (in SUN).
     * @param {AccountResourceMessage} resources - The sender's resource snapshot.
     * @returns {bigint} The energy cost in SUN.
     */
    protected _netEnergyCost(energyUsed: number, energyPrice: number, resources: AccountResourceMessage): bigint;
    /**
     * Estimates the energy and bandwidth fee of a smart contract call from a
     * constant contract simulation result.
     *
     * @protected
     * @param {Object} simulation - The result of a `triggerConstantContract` call.
     * @param {Transaction} simulation.transaction - The simulated transaction.
     * @param {number} [simulation.energy_used] - The estimated energy consumption.
     * @returns {Promise<bigint>} The estimated fee in SUN.
     */
    protected _estimateContractFee({ transaction, energy_used: energyUsed }: {
        transaction: Transaction;
        energy_used?: number;
    }): Promise<bigint>;
    /**
     * Quotes the costs of a TRC-20 transfer operation, split by resource.
     *
     * @protected
     * @param {TransferOptions} options - The transfer's options.
     * @returns {Promise<TronContractCosts>} The transfer's energy and bandwidth costs.
     * @throws {TransferError} If the account's token balance is below the transfer amount.
     */
    protected _quoteTransferCosts({ token, recipient, amount }: TransferOptions): Promise<TronContractCosts>;
    /**
     * Returns whether a committed transaction executed successfully.
     *
     * @protected
     * @param {TronTransactionReceipt} receipt - The native tron receipt.
     * @returns {boolean} The execution result.
     */
    protected _isTransactionSuccessful(receipt: TronTransactionReceipt): boolean;
    /**
     * Returns the number of the latest solidified (irreversible) block, or null when it can't be resolved.
     *
     * @protected
     * @returns {Promise<number | null>} The solidified block number, or null.
     */
    protected _getSolidifiedBlockNumber(): Promise<number | null>;
    /**
     * Returns the bandwidth cost of a tron web's transaction.
     *
     * @protected
     * @param {Transaction} transaction - The tron web's transaction.
     * @param {TronBandwidthCostOptions} [options] - Bandwidth calculation options.
     * @returns {Promise<bigint>} The bandwidth cost in SUN.
     */
    protected _getBandwidthCost(transaction: Transaction, options?: TronBandwidthCostOptions): Promise<bigint>;
}
export type Transaction = import("tronweb").Types.Transaction;
export type TronTransactionReceipt = import("tronweb").Types.TransactionInfo;
export type TransactionReceipt = import("@tetherto/wdk-wallet").TransactionReceipt;
export type WaitForTransactionOptions = import("@tetherto/wdk-wallet").WaitForTransactionOptions;
export type IWalletAccountTron = import("./wallet-account-tron.js").IWalletAccountTron;
export type WalletAccountTron = import("./wallet-account-tron.js").default;
/**
 * The tron-specific fields added to a normalized transaction receipt.
 */
export type TronTransactionDetails = {
    /**
     * - The confirmation depth (null when the solidified block can't be resolved).
     */
    confirmations: number | null;
    /**
     * - The native tron receipt, or null while the transaction is pending or dropped.
     */
    receipt: TronTransactionReceipt | null;
};
export type AccountResourceMessage = import("tronweb").Types.AccountResourceMessage;
export type TriggerSmartContractOptions = import("tronweb").Types.TriggerSmartContractOptions;
export type ContractFunctionParameter = import("tronweb").Types.ContractFunctionParameter;
export type TransactionResult = import("@tetherto/wdk-wallet").TransactionResult;
export type TransferOptions = import("@tetherto/wdk-wallet").TransferOptions;
export type TransferResult = import("@tetherto/wdk-wallet").TransferResult;
/**
 * A native tronix (TRX) transfer.
 */
export type TronTrxTransfer = {
    /**
     * - The transaction's recipient.
     */
    to: string;
    /**
     * - The amount of tronixs to send to the recipient (in suns).
     */
    value: number | bigint;
};
/**
 * A smart contract call.
 */
export type TronSmartContractCall = {
    /**
     * - The address of the smart contract to call.
     */
    contractAddress: string;
    /**
     * - The function selector to invoke (e.g. 'transfer(address,uint256)').
     */
    functionSelector: string;
    /**
     * - The parameters to pass to the function (default: []).
     */
    parameters?: ContractFunctionParameter[];
    /**
     * - The options the call is built with (e.g. `feeLimit`, `callValue`). The call is always built locally; the query options `_isConstant`, `estimateEnergy` and `confirmed` and the `blockHeader` option are ignored.
     */
    options?: TriggerSmartContractOptions;
};
/**
 * A transaction the wallet can send. One of:
 * - a native tronix transfer ({@link TronTrxTransfer});
 * - a smart contract call ({@link TronSmartContractCall});
 * - a pre-built tron web transaction.
 */
export type TronTransaction = TronTrxTransfer | TronSmartContractCall | Transaction;
export type TronWalletConfig = {
    /**
     * - The url of the tron web provider, or an instance of the {@link TronWeb} class. It's also possible to provide a list of urls or {@link TronWeb} instances instead. In such case, connection errors will cause the wallet to automatically fallback on the next provider in the list. When passing {@link TronWeb} instances, the first one becomes the wallet's primary client; the others contribute only their `fullNode` / `solidityNode` / `eventServer` to the failover pool.
     */
    provider?: string | TronWeb | (string | TronWeb)[];
    /**
     * - If set and if 'provider' is a list of urls or {@link TronWeb} instances, the number of additional retry attempts after the initial call fails. Total attempts = `1 + retries`. For example, `retries: 3` with 4 providers will try each provider once before throwing. If `retries` exceeds the number of providers, the failover will loop back and retry already-failed providers in round-robin order. Default: 3.
     */
    retries?: number;
    /**
     * - The maximum fee amount for transfer operations. The transfer's energy counts at full price, even when the account's staked energy covers it, since the fee limit signed on chain caps all the energy the transfer uses.
     */
    transferMaxFee?: number | bigint;
    /**
     * - The maximum fee amount for sendTransaction and signTransaction operations. It also caps the fee limit signed on chain: a smart contract call without a `feeLimit` gets the highest one the cap allows, with its energy counted at full price as for transfers, and one above the cap is refused.
     */
    transactionMaxFee?: number | bigint;
};
export type TronActivationFee = {
    /**
     * - The portion of the fee used for account activation.
     */
    activationFee: bigint;
};
export type TronBandwidthCostOptions = {
    /**
     * - Whether the transaction activates a new recipient account.
     */
    isActivation?: boolean;
    /**
     * - Resource snapshot returned by `getAccountResources` for the sender.
     */
    resources?: AccountResourceMessage;
};
/**
 * The `TriggerSmartContract` parameter value used to estimate a smart contract call's energy cost.
 */
export type EstimateEnergyCostValue = {
    /**
     * - The smart contract address (hex).
     */
    contract_address: string;
    /**
     * - The encoded call data.
     */
    data: string;
    /**
     * - The caller's address (hex).
     */
    owner_address: string;
    /**
     * - The amount of tronixs (in suns) sent along with the call.
     */
    call_value?: number;
};
/**
 * The costs of a smart contract call, split by resource.
 */
export type TronContractCosts = {
    /**
     * - The TRX (in suns) burned for the energy the account's staked energy does not cover.
     */
    energyCost: bigint;
    /**
     * - The value (in suns) of all the energy the call uses, staked energy included.
     */
    totalEnergyCost: bigint;
    /**
     * - The TRX (in suns) burned for the bandwidth the account's free and staked bandwidth do not cover.
     */
    bandwidthCost: bigint;
    /**
     * - The highest fee limit (in suns) the network accepts, if the node reports it.
     */
    maxFeeLimit?: bigint;
};
import { IWalletAccountReadOnly, WalletAccountReadOnly } from '@tetherto/wdk-wallet';
import { TronWeb } from 'tronweb';
