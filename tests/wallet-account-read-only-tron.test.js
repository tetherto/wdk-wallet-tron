import { beforeEach, describe, expect, jest, test } from '@jest/globals'

import { TronWeb, Trx, utils } from 'tronweb'
import { NoSuchElementError, ProviderError, ProviderErrorReason, ProviderRequiredError, TransferError, ValueError } from '@tetherto/wdk-wallet'

const ADDRESS = 'TXngH8bVadn9ZWtKBgjKQcqN1GsZ7A1jcb'

const getBalanceMock = jest.fn()
const getAccountMock = jest.fn()
const getAccountResourcesMock = jest.fn()
const getTransactionInfoMock = jest.fn()
const getUnconfirmedTransactionInfoMock = jest.fn()
const getConfirmedCurrentBlockMock = jest.fn()
const getChainParametersMock = jest.fn()
const getCurrentRefBlockParamsMock = jest.fn()

const triggerConstantContractMock = jest.fn()
const triggerSmartContractMock = jest.fn()
const sendTrxMock = jest.fn()
const freezeBalanceV2Mock = jest.fn()

jest.unstable_mockModule('tronweb', () => {
  const TronWebMock = jest.fn().mockImplementation((options) => {
    const provider = new TronWeb(options)

    provider.trx = {
      getBalance: getBalanceMock,
      getAccount: getAccountMock,
      getAccountResources: getAccountResourcesMock,
      getTransactionInfo: getTransactionInfoMock,
      getUnconfirmedTransactionInfo: getUnconfirmedTransactionInfoMock,
      getConfirmedCurrentBlock: getConfirmedCurrentBlockMock,
      getChainParameters: getChainParametersMock,
      getCurrentRefBlockParams: getCurrentRefBlockParamsMock
    }

    provider.transactionBuilder = {
      triggerConstantContract: triggerConstantContractMock,
      triggerSmartContract: triggerSmartContractMock,
      sendTrx: sendTrxMock,
      freezeBalanceV2: freezeBalanceV2Mock
    }

    return provider
  })

  // Assigns static properties of the 'TronWeb' class to the mock constructor:
  Object.defineProperties(TronWebMock, Object.getOwnPropertyDescriptors(TronWeb))

  return {
    TronWeb: TronWebMock,
    Trx,
    utils
  }
})

const { WalletAccountReadOnlyTron } = await import('../index.js')

const DUMMY_REF_BLOCK_PARAMS = {
  ref_block_bytes: '1234',
  ref_block_hash: '0011223344556677',
  expiration: 1_700_000_060_000,
  timestamp: 1_700_000_000_000
}

describe('WalletAccountReadOnlyTron', () => {
  let account

  beforeEach(() => {
    jest.clearAllMocks()

    getCurrentRefBlockParamsMock.mockResolvedValue(DUMMY_REF_BLOCK_PARAMS)

    account = new WalletAccountReadOnlyTron(ADDRESS, {
      provider: 'https://tron.web.provider/'
    })
  })

  describe('verify', () => {
    const MESSAGE = 'Dummy message to sign.'
    const SIGNATURE = '0x67b1e4bb9a9b070cd60776ceab1ff4d7c4d4997bb5b4a71757da646f75d847e6600c22d8d83caa13d42c33099f75ba5ec30390467392aa78a3e5319da6c30e291b'

    test('should return true for a valid signature', async () => {
      const result = await account.verify(MESSAGE, SIGNATURE)

      expect(result).toBe(true)
    })

    test('should return false for an invalid signature', async () => {
      const result = await account.verify('Another message.', SIGNATURE)

      expect(result).toBe(false)
    })

    test('should return false for an address with invalid casing', async () => {
      const lowercasedAddressAccount = new WalletAccountReadOnlyTron(ADDRESS.toLowerCase())

      const result = await lowercasedAddressAccount.verify(MESSAGE, SIGNATURE)

      expect(result).toBe(false)
    })

    test('should throw on a malformed signature', async () => {
      await expect(account.verify(MESSAGE, '0xinvalid'))
        .rejects.toThrow(/invalid BytesLike value/)
    })
  })

  describe('getBalance', () => {
    test('should return the correct balance of the account', async () => {
      const DUMMY_BALANCE = 1_000_000_000
      getBalanceMock.mockResolvedValue(DUMMY_BALANCE)

      const balance = await account.getBalance()

      expect(getBalanceMock).toHaveBeenCalledWith(ADDRESS)
      expect(balance).toBe(1_000_000_000n)
    })

    test('should throw if the account is not connected to tron web', async () => {
      const disconnectedAccount = new WalletAccountReadOnlyTron(ADDRESS)
      await expect(disconnectedAccount.getBalance())
        .rejects.toStrictEqual(new ProviderRequiredError('The wallet must be connected to tron web to retrieve balances.'))
    })
  })

  describe('getTokenBalance', () => {
    const TOKEN_ADDRESS = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t'

    test('should return the correct token balance of the account', async () => {
      const DUMMY_CONSTANT_RESULT = {
        constant_result: ['00000000000000000000000000000000000000000000000000000000000f4240']
      }

      triggerConstantContractMock.mockResolvedValue(DUMMY_CONSTANT_RESULT)

      const balance = await account.getTokenBalance(TOKEN_ADDRESS)

      expect(triggerConstantContractMock).toHaveBeenCalledWith(
        TOKEN_ADDRESS,
        'balanceOf(address)',
        {},
        [{ type: 'address', value: TronWeb.address.toHex(ADDRESS) }],
        TronWeb.address.toHex(ADDRESS)
      )

      expect(balance).toBe(1_000_000n)
    })

    test('should throw if the account is not connected to tron web', async () => {
      const disconnectedAccount = new WalletAccountReadOnlyTron(ADDRESS)
      await expect(disconnectedAccount.getTokenBalance(TOKEN_ADDRESS))
        .rejects.toStrictEqual(new ProviderRequiredError('The wallet must be connected to tron web to retrieve token balances.'))
    })
  })

  describe('getAllowance', () => {
    const TOKEN_ADDRESS = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t'
    const SPENDER = 'TAibbFBAkcNioexXTFWKbp65mgLp7JiqHD'

    test('should return the correct allowance of the spender', async () => {
      const DUMMY_CONSTANT_RESULT = {
        constant_result: ['00000000000000000000000000000000000000000000000000000000000f4240']
      }

      triggerConstantContractMock.mockResolvedValue(DUMMY_CONSTANT_RESULT)

      const allowance = await account.getAllowance(TOKEN_ADDRESS, SPENDER)

      expect(triggerConstantContractMock).toHaveBeenCalledWith(
        TOKEN_ADDRESS,
        'allowance(address,address)',
        {},
        [
          { type: 'address', value: TronWeb.address.toHex(ADDRESS) },
          { type: 'address', value: TronWeb.address.toHex(SPENDER) }
        ],
        TronWeb.address.toHex(ADDRESS)
      )

      expect(allowance).toBe(1_000_000n)
    })

    test('should throw if the account is not connected to tron web', async () => {
      const disconnectedAccount = new WalletAccountReadOnlyTron(ADDRESS)
      await expect(disconnectedAccount.getAllowance(TOKEN_ADDRESS, SPENDER))
        .rejects.toStrictEqual(new ProviderRequiredError('The wallet must be connected to tron web to retrieve allowances.'))
    })
  })

  describe('quoteSendTransaction', () => {
    const RECIPIENT = 'TAibbFBAkcNioexXTFWKbp65mgLp7JiqHD'

    const transferTx = (to) => ({
      txID: 'dummy-tx-id',
      raw_data: {
        contract: [{
          type: 'TransferContract',
          parameter: {
            value: {
              amount: 1_000_000,
              owner_address: TronWeb.address.toHex(ADDRESS),
              to_address: TronWeb.address.toHex(to)
            }
          }
        }]
      },
      raw_data_hex: '0a' + '00'.repeat(100)
    })

    const prebuiltTx = (type, value) => ({
      txID: 'dummy-tx-id',
      raw_data: {
        contract: [{
          type,
          parameter: { value: { owner_address: TronWeb.address.toHex(ADDRESS), ...value } }
        }]
      },
      raw_data_hex: '0a' + '00'.repeat(100)
    })

    test('should successfully quote a tronix transfer', async () => {
      const TRANSACTION = { to: RECIPIENT, value: 1_000_000 }
      const EXPECTED_FEE = 245_000n

      sendTrxMock.mockResolvedValue(transferTx(RECIPIENT))

      getAccountMock.mockResolvedValue({ address: RECIPIENT }) // recipient already activated

      getAccountResourcesMock.mockResolvedValue({
        freeNetLimit: 5000,
        freeNetUsed: 4900,
        NetLimit: 0,
        NetUsed: 0
      })

      const { fee, activationFee } = await account.quoteSendTransaction(TRANSACTION)

      expect(sendTrxMock).toHaveBeenCalledWith(TRANSACTION.to, TRANSACTION.value, ADDRESS, { blockHeader: DUMMY_REF_BLOCK_PARAMS })
      expect(getAccountMock).toHaveBeenCalledWith(TronWeb.address.toHex(RECIPIENT))
      expect(getAccountResourcesMock).toHaveBeenCalledWith(ADDRESS)

      expect(fee).toBe(EXPECTED_FEE)
      expect(activationFee).toBe(0n)
    })

    test('should quote 1.1 TRX for account activation when resources are missing', async () => {
      const TRANSACTION = { to: ADDRESS, value: 1_000_000 }
      // 1 TRX (Activation) + 0.1 TRX (Fixed Bandwidth Burn) = 1.1 TRX = 1,100,000 SUN
      const EXPECTED_FEE = 1_100_000n
      const EXPECTED_ACTIVATION_FEE = 1_000_000n

      sendTrxMock.mockResolvedValue(transferTx(ADDRESS))

      getAccountMock.mockResolvedValue({}) // Account does not exist

      getAccountResourcesMock.mockResolvedValue({
        freeNetLimit: 5000,
        freeNetUsed: 0,
        NetLimit: 0,
        NetUsed: 0
      })

      const { fee, activationFee } = await account.quoteSendTransaction(TRANSACTION)

      expect(sendTrxMock).toHaveBeenCalledWith(TRANSACTION.to, TRANSACTION.value, ADDRESS, { blockHeader: DUMMY_REF_BLOCK_PARAMS })
      expect(getAccountMock).toHaveBeenCalledWith(TronWeb.address.toHex(ADDRESS))
      expect(getAccountResourcesMock).toHaveBeenCalledWith(ADDRESS)
      expect(fee).toBe(EXPECTED_FEE)
      expect(activationFee).toBe(EXPECTED_ACTIVATION_FEE)
    })

    test('should quote only 1 TRX for account activation when frozen bandwidth is sufficient', async () => {
      const TRANSACTION = { to: ADDRESS, value: 1_000_000 }
      // 1 TRX (Activation) + 0 SUN (Frozen BP covers it) = 1,000,000 SUN
      const EXPECTED_FEE = 1_000_000n
      const EXPECTED_ACTIVATION_FEE = 1_000_000n

      sendTrxMock.mockResolvedValue(transferTx(ADDRESS))

      getAccountMock.mockResolvedValue({}) // Account does not exist

      getAccountResourcesMock.mockResolvedValue({
        freeNetLimit: 5000,
        freeNetUsed: 0,
        NetLimit: 5000,
        NetUsed: 0
      })

      const { fee, activationFee } = await account.quoteSendTransaction(TRANSACTION)

      expect(sendTrxMock).toHaveBeenCalledWith(TRANSACTION.to, TRANSACTION.value, ADDRESS, { blockHeader: DUMMY_REF_BLOCK_PARAMS })
      expect(getAccountMock).toHaveBeenCalledWith(TronWeb.address.toHex(ADDRESS))
      expect(getAccountResourcesMock).toHaveBeenCalledWith(ADDRESS)
      expect(fee).toBe(EXPECTED_FEE)
      expect(activationFee).toBe(EXPECTED_ACTIVATION_FEE)
    })

    test('should include the memo fee', async () => {
      const PREBUILT = transferTx(RECIPIENT)
      PREBUILT.raw_data.data = '68656c6c6f'

      getAccountMock.mockResolvedValue({ address: RECIPIENT })
      getAccountResourcesMock.mockResolvedValue({ freeNetLimit: 5000, freeNetUsed: 0, NetLimit: 0, NetUsed: 0 })
      getChainParametersMock.mockResolvedValue([{ key: 'getMemoFee', value: 1_000_000 }])

      const { fee, activationFee } = await account.quoteSendTransaction(PREBUILT)

      expect(getAccountMock).toHaveBeenCalledWith(TronWeb.address.toHex(RECIPIENT))
      expect(getAccountResourcesMock).toHaveBeenCalledWith(ADDRESS)
      expect(fee).toBe(1_000_000n)
      expect(activationFee).toBe(0n)
    })

    test('should fetch the chain parameters once when several fixed fees apply', async () => {
      const PREBUILT = prebuiltTx('AccountPermissionUpdateContract')
      PREBUILT.raw_data.data = '68656c6c6f'
      PREBUILT.signature = ['deadbeef', 'cafebabe']

      getAccountResourcesMock.mockResolvedValue({ freeNetLimit: 5000, freeNetUsed: 0, NetLimit: 0, NetUsed: 0 })
      getChainParametersMock.mockResolvedValue([
        { key: 'getUpdateAccountPermissionFee', value: 100_000_000 },
        { key: 'getMemoFee', value: 1_000_000 },
        { key: 'getMultiSignFee', value: 2_000_000 }
      ])

      const { fee, activationFee } = await account.quoteSendTransaction(PREBUILT)

      expect(getAccountResourcesMock).toHaveBeenCalledWith(ADDRESS)
      expect(getChainParametersMock).toHaveBeenCalledTimes(1)
      expect(fee).toBe(103_000_000n)
      expect(activationFee).toBe(0n)
    })

    test('should not include the multi-signature fee for a single signature', async () => {
      const SIGNED_TX = { ...transferTx(RECIPIENT), signature: ['deadbeef'] }

      getAccountMock.mockResolvedValue({ address: RECIPIENT })
      getAccountResourcesMock.mockResolvedValue({ freeNetLimit: 5000, freeNetUsed: 0, NetLimit: 0, NetUsed: 0 })
      getChainParametersMock.mockResolvedValue([{ key: 'getMultiSignFee', value: 1_000_000 }])

      const { fee, activationFee } = await account.quoteSendTransaction(SIGNED_TX)

      expect(getAccountMock).toHaveBeenCalledWith(TronWeb.address.toHex(RECIPIENT))
      expect(getAccountResourcesMock).toHaveBeenCalledWith(ADDRESS)
      expect(fee).toBe(0n)
      expect(activationFee).toBe(0n)
    })

    test('should throw if the node does not report a fixed fee that applies', async () => {
      getAccountResourcesMock.mockResolvedValue({ freeNetLimit: 5000, freeNetUsed: 0, NetLimit: 0, NetUsed: 0 })
      getChainParametersMock.mockResolvedValue([]) // what tron web returns if the node answers with an error

      const promise = account.quoteSendTransaction(prebuiltTx('AccountPermissionUpdateContract'))

      await expect(promise).rejects.toBeInstanceOf(ProviderError)
      await expect(promise).rejects.toMatchObject({
        reason: ProviderErrorReason.INTERNAL_SERVER_ERROR,
        message: "The node did not report the 'getUpdateAccountPermissionFee' chain parameter."
      })
      expect(getAccountResourcesMock).toHaveBeenCalledWith(ADDRESS)
    })

    test('should not charge a fixed fee that the network sets to zero', async () => {
      const PREBUILT = transferTx(RECIPIENT)
      PREBUILT.raw_data.data = '68656c6c6f'

      getAccountMock.mockResolvedValue({ address: RECIPIENT })
      getAccountResourcesMock.mockResolvedValue({ freeNetLimit: 5000, freeNetUsed: 0, NetLimit: 0, NetUsed: 0 })
      getChainParametersMock.mockResolvedValue([{ key: 'getMemoFee' }]) // nodes leave out zero values

      const { fee, activationFee } = await account.quoteSendTransaction(PREBUILT)

      expect(getAccountMock).toHaveBeenCalledWith(TronWeb.address.toHex(RECIPIENT))
      expect(getAccountResourcesMock).toHaveBeenCalledWith(ADDRESS)
      expect(fee).toBe(0n)
      expect(activationFee).toBe(0n)
    })

    test('should quote an account creation as an activation without looking the account up', async () => {
      // 1 TRX (Activation) + 0.1 TRX (Fixed Bandwidth Burn) = 1.1 TRX = 1,100,000 SUN
      const EXPECTED_FEE = 1_100_000n
      const EXPECTED_ACTIVATION_FEE = 1_000_000n
      const PREBUILT = prebuiltTx('AccountCreateContract', { account_address: TronWeb.address.toHex(RECIPIENT) })

      getAccountResourcesMock.mockResolvedValue({ freeNetLimit: 5000, freeNetUsed: 0, NetLimit: 0, NetUsed: 0 })

      const { fee, activationFee } = await account.quoteSendTransaction(PREBUILT)

      expect(getAccountResourcesMock).toHaveBeenCalledWith(ADDRESS)
      expect(getAccountMock).not.toHaveBeenCalled()
      expect(getChainParametersMock).not.toHaveBeenCalled()
      expect(fee).toBe(EXPECTED_FEE)
      expect(activationFee).toBe(EXPECTED_ACTIVATION_FEE)
    })

    test.each([
      ['AccountPermissionUpdateContract', 'getUpdateAccountPermissionFee', 100_000_000, 100_000_000n],
      ['WitnessCreateContract', 'getAccountUpgradeCost', 9_999_000_000, 9_999_000_000n],
      ['AssetIssueContract', 'getAssetIssueFee', 1_024_000_000, 1_024_000_000n],
      ['ExchangeCreateContract', 'getExchangeCreateFee', 1_024_000_000, 1_024_000_000n]
    ])('should include the fixed network fee for %s', async (type, key, value, expectedFee) => {
      getAccountResourcesMock.mockResolvedValue({ freeNetLimit: 5000, freeNetUsed: 0, NetLimit: 0, NetUsed: 0 })
      getChainParametersMock.mockResolvedValue([{ key, value }])

      const { fee, activationFee } = await account.quoteSendTransaction(prebuiltTx(type))

      expect(getAccountResourcesMock).toHaveBeenCalledWith(ADDRESS)
      expect(fee).toBe(expectedFee)
      expect(activationFee).toBe(0n)
    })

    test('should not fetch chain parameters for a plain TRX transfer', async () => {
      const TRANSACTION = { to: RECIPIENT, value: 1_000_000 }

      sendTrxMock.mockResolvedValue(transferTx(RECIPIENT))
      getAccountMock.mockResolvedValue({ address: RECIPIENT })
      getAccountResourcesMock.mockResolvedValue({ freeNetLimit: 5000, freeNetUsed: 0, NetLimit: 0, NetUsed: 0 })

      const { fee, activationFee } = await account.quoteSendTransaction(TRANSACTION)

      expect(sendTrxMock).toHaveBeenCalledWith(TRANSACTION.to, TRANSACTION.value, ADDRESS, { blockHeader: DUMMY_REF_BLOCK_PARAMS })
      expect(getAccountMock).toHaveBeenCalledWith(TronWeb.address.toHex(RECIPIENT))
      expect(getAccountResourcesMock).toHaveBeenCalledWith(ADDRESS)
      expect(getChainParametersMock).not.toHaveBeenCalled()
      expect(fee).toBe(0n)
      expect(activationFee).toBe(0n)
    })

    test('should quote a smart contract call (energy + bandwidth, no activation fee)', async () => {
      const CONTRACT = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t'
      const CALL = {
        contractAddress: CONTRACT,
        functionSelector: 'approve(address,uint256)',
        parameters: [{ type: 'address', value: RECIPIENT }, { type: 'uint256', value: 100 }],
        options: { feeLimit: 15_000_000 }
      }
      // energy_used (10000) * energy price (420) = 4,200,000 SUN; bandwidth covered by the free limit
      const EXPECTED_FEE = 4_200_000n

      triggerSmartContractMock.mockResolvedValue({
        transaction: {
          txID: 'contract-tx-id',
          raw_data: {
            contract: [{
              type: 'TriggerSmartContract',
              parameter: {
                value: {
                  contract_address: TronWeb.address.toHex(CONTRACT),
                  owner_address: TronWeb.address.toHex(ADDRESS),
                  data: 'deadbeef',
                  call_value: 0
                }
              }
            }]
          },
          raw_data_hex: '0a' + '00'.repeat(200)
        }
      })

      triggerConstantContractMock.mockResolvedValue({ energy_used: 10000 })

      getAccountResourcesMock.mockResolvedValue({
        freeNetLimit: 5000,
        freeNetUsed: 0,
        NetLimit: 0,
        NetUsed: 0,
        EnergyLimit: 0,
        EnergyUsed: 0
      })

      getChainParametersMock.mockResolvedValue([{ key: 'getEnergyFee', value: 420 }])

      const { fee, activationFee } = await account.quoteSendTransaction(CALL)

      expect(triggerSmartContractMock).toHaveBeenCalledWith(
        CONTRACT,
        'approve(address,uint256)',
        { feeLimit: 15_000_000, txLocal: true, blockHeader: DUMMY_REF_BLOCK_PARAMS },
        CALL.parameters,
        TronWeb.address.toHex(ADDRESS)
      )
      expect(triggerConstantContractMock).toHaveBeenCalledWith(
        TronWeb.address.toHex(CONTRACT),
        '',
        { input: 'deadbeef', callValue: 0 },
        [],
        TronWeb.address.toHex(ADDRESS)
      )
      expect(fee).toBe(EXPECTED_FEE)
      expect(activationFee).toBe(0n)

      expect(getAccountResourcesMock).toHaveBeenCalledWith(ADDRESS)
      expect(getChainParametersMock).toHaveBeenCalledWith()
    })

    test('should quote a pre-built transaction (bandwidth only, no energy, no activation)', async () => {
      const PREBUILT = {
        txID: 'freeze-tx-id',
        raw_data: {
          contract: [{
            type: 'FreezeBalanceV2Contract',
            parameter: { value: { owner_address: TronWeb.address.toHex(ADDRESS), frozen_balance: 10_000_000, resource: 'ENERGY' } }
          }]
        },
        raw_data_hex: '0a' + '00'.repeat(100)
      }
      const EXPECTED_FEE = 245_000n

      getAccountResourcesMock.mockResolvedValue({
        freeNetLimit: 0,
        freeNetUsed: 0,
        NetLimit: 0,
        NetUsed: 0
      })

      const { fee, activationFee } = await account.quoteSendTransaction(PREBUILT)

      expect(triggerConstantContractMock).not.toHaveBeenCalled()
      expect(getChainParametersMock).not.toHaveBeenCalled()
      expect(fee).toBe(EXPECTED_FEE)
      expect(activationFee).toBe(0n)

      expect(getAccountResourcesMock).toHaveBeenCalledWith(ADDRESS)
    })

    test('should throw if the account is not connected to tron web', async () => {
      const disconnectedAccount = new WalletAccountReadOnlyTron(ADDRESS)
      await expect(disconnectedAccount.quoteSendTransaction({ to: ADDRESS, value: 1000 }))
        .rejects.toStrictEqual(new ProviderRequiredError('The wallet must be connected to tron web to quote transactions.'))
    })
  })

  describe('quoteTransfer', () => {
    test('should successfully quote a transfer operation', async () => {
      const TRANSFER = {
        token: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
        recipient: 'TAibbFBAkcNioexXTFWKbp65mgLp7JiqHD',
        amount: 100_000_000
      }
      const EXPECTED_FEE = 0n

      triggerConstantContractMock.mockResolvedValue({
        constant_result: ['0000000000000000000000000000000000000000000000000000000000000064'],
        energy_used: 10000,
        transaction: {
          raw_data_hex: '0a' + '00'.repeat(200)
        }
      })

      getAccountResourcesMock.mockResolvedValue({
        freeNetLimit: 5000,
        freeNetUsed: 0,
        NetLimit: 0,
        NetUsed: 0,
        EnergyLimit: 100000,
        EnergyUsed: 0
      })

      getChainParametersMock.mockResolvedValue([
        { key: 'getEnergyFee', value: 420 }
      ])

      const { fee, activationFee } = await account.quoteTransfer(TRANSFER)

      expect(triggerConstantContractMock).toHaveBeenCalledWith(
        TRANSFER.token,
        'transfer(address,uint256)',
        {},
        [
          { type: 'address', value: TronWeb.address.toHex(TRANSFER.recipient) },
          { type: 'uint256', value: TRANSFER.amount }
        ],
        TronWeb.address.toHex(ADDRESS)
      )

      expect(getAccountResourcesMock).toHaveBeenCalledWith(ADDRESS)
      expect(getChainParametersMock).toHaveBeenCalled()

      expect(fee).toBe(EXPECTED_FEE)
      expect(activationFee).toBe(undefined)
    })

    test('should quote based on energy deficit', async () => {
      const TRANSFER = {
        token: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
        recipient: 'TAibbFBAkcNioexXTFWKbp65mgLp7JiqHD',
        amount: 100_000_000
      }
      const ENERGY_NEEDED = 10000
      const AVAILABLE_ENERGY = 4000
      const ENERGY_PRICE = 420
      // (10000 - 4000) * 420 = 2,520,000 SUN
      // Bandwidth is 0 because of free limit
      const EXPECTED_FEE = 2_520_000n

      triggerConstantContractMock.mockResolvedValue({
        constant_result: ['0000000000000000000000000000000000000000000000000000000000000064'],
        energy_used: ENERGY_NEEDED,
        transaction: {
          raw_data_hex: '0a' + '00'.repeat(200)
        }
      })

      getAccountResourcesMock.mockResolvedValue({
        freeNetLimit: 5000,
        freeNetUsed: 0,
        NetLimit: 0,
        NetUsed: 0,
        EnergyLimit: 100000,
        EnergyUsed: 100000 - AVAILABLE_ENERGY
      })

      getChainParametersMock.mockResolvedValue([
        { key: 'getEnergyFee', value: ENERGY_PRICE }
      ])

      const { fee, activationFee } = await account.quoteTransfer(TRANSFER)

      expect(triggerConstantContractMock).toHaveBeenCalledWith(
        TRANSFER.token,
        'transfer(address,uint256)',
        {},
        [
          { type: 'address', value: TronWeb.address.toHex(TRANSFER.recipient) },
          { type: 'uint256', value: TRANSFER.amount }
        ],
        TronWeb.address.toHex(ADDRESS)
      )
      expect(getAccountResourcesMock).toHaveBeenCalledWith(ADDRESS)
      expect(getChainParametersMock).toHaveBeenCalled()

      expect(fee).toBe(EXPECTED_FEE)
      expect(activationFee).toBe(undefined)
    })

    test('should throw an insufficient token balance transfer error when simulation reverts and balance is below the transfer amount', async () => {
      const TRANSFER = {
        token: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
        recipient: 'TAibbFBAkcNioexXTFWKbp65mgLp7JiqHD',
        amount: 100_000_000
      }

      // transfer simulation reverts
      triggerConstantContractMock.mockRejectedValueOnce(new Error('REVERT opcode'))
      // balanceOf returns 50_000_000 (0x02faf080) — below the transfer amount
      triggerConstantContractMock.mockResolvedValueOnce({
        constant_result: ['0000000000000000000000000000000000000000000000000000000002faf080']
      })

      await expect(account.quoteTransfer(TRANSFER))
        .rejects.toThrow(expect.objectContaining({ constructor: TransferError, message: 'Insufficient token balance for the transfer.', reason: 'INSUFFICIENT_TOKEN_BALANCE' }))

      expect(triggerConstantContractMock).toHaveBeenNthCalledWith(
        1,
        TRANSFER.token,
        'transfer(address,uint256)',
        {},
        [
          { type: 'address', value: TronWeb.address.toHex(TRANSFER.recipient) },
          { type: 'uint256', value: TRANSFER.amount }
        ],
        TronWeb.address.toHex(ADDRESS)
      )
      expect(triggerConstantContractMock).toHaveBeenNthCalledWith(
        2,
        TRANSFER.token,
        'balanceOf(address)',
        {},
        [{ type: 'address', value: TronWeb.address.toHex(ADDRESS) }],
        TronWeb.address.toHex(ADDRESS)
      )
    })

    test('should rethrow the original error when simulation reverts but balance is sufficient', async () => {
      const TRANSFER = {
        token: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
        recipient: 'TAibbFBAkcNioexXTFWKbp65mgLp7JiqHD',
        amount: 100_000_000
      }

      const originalError = new Error('REVERT opcode')

      // transfer simulation reverts
      triggerConstantContractMock.mockRejectedValueOnce(originalError)
      // balanceOf returns 200_000_000 (0x0bebc200) — above the transfer amount
      triggerConstantContractMock.mockResolvedValueOnce({
        constant_result: ['000000000000000000000000000000000000000000000000000000000bebc200']
      })

      await expect(account.quoteTransfer(TRANSFER)).rejects.toBe(originalError)

      expect(triggerConstantContractMock).toHaveBeenNthCalledWith(
        1,
        TRANSFER.token,
        'transfer(address,uint256)',
        {},
        [
          { type: 'address', value: TronWeb.address.toHex(TRANSFER.recipient) },
          { type: 'uint256', value: TRANSFER.amount }
        ],
        TronWeb.address.toHex(ADDRESS)
      )
      expect(triggerConstantContractMock).toHaveBeenNthCalledWith(
        2,
        TRANSFER.token,
        'balanceOf(address)',
        {},
        [{ type: 'address', value: TronWeb.address.toHex(ADDRESS) }],
        TronWeb.address.toHex(ADDRESS)
      )
    })

    test('should throw if the account is not connected to tron web', async () => {
      const disconnectedAccount = new WalletAccountReadOnlyTron(ADDRESS)
      await expect(disconnectedAccount.quoteTransfer({
        token: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
        recipient: ADDRESS,
        amount: 100
      }))
        .rejects.toStrictEqual(new ProviderRequiredError('The wallet must be connected to tron web to quote transfer operations.'))
    })
  })

  describe('getTransactionReceipt', () => {
    const TRANSACTION_HASH = 'abc123def456'

    test('should return the correct transaction receipt', async () => {
      const DUMMY_RECEIPT = {
        id: TRANSACTION_HASH,
        blockNumber: 12345,
        fee: 1000,
        result: 'SUCCESS'
      }

      getTransactionInfoMock.mockResolvedValue(DUMMY_RECEIPT)

      const receipt = await account.getTransactionReceipt(TRANSACTION_HASH)

      expect(getTransactionInfoMock).toHaveBeenCalledWith(TRANSACTION_HASH)
      expect(receipt).toEqual(DUMMY_RECEIPT)
    })

    test('should return null if the transaction has not been included in a block yet', async () => {
      getTransactionInfoMock.mockResolvedValue({})

      const receipt = await account.getTransactionReceipt(TRANSACTION_HASH)

      expect(getTransactionInfoMock).toHaveBeenCalledWith(TRANSACTION_HASH)
      expect(receipt).toBe(null)
    })

    test('should throw if the account is not connected to tron web', async () => {
      const disconnectedAccount = new WalletAccountReadOnlyTron(ADDRESS)
      await expect(disconnectedAccount.getTransactionReceipt(TRANSACTION_HASH))
        .rejects.toStrictEqual(new ProviderRequiredError('The wallet must be connected to tron web to fetch transaction receipts.'))
    })
  })

  describe('getTransaction', () => {
    const TRANSACTION_HASH = 'c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2'

    test('should throw ValueError when the transaction id is malformed', async () => {
      await expect(account.getTransaction('not-a-valid-txid'))
        .rejects.toThrow(expect.objectContaining({ constructor: ValueError, message: "Invalid transaction id: 'not-a-valid-txid'." }))
      expect(getUnconfirmedTransactionInfoMock).not.toHaveBeenCalled()
    })

    test('should throw NoSuchElementError when the transaction is not known', async () => {
      getUnconfirmedTransactionInfoMock.mockResolvedValue({})

      await expect(account.getTransaction(TRANSACTION_HASH))
        .rejects.toThrow(expect.objectContaining({ constructor: NoSuchElementError, message: `No transaction found for '${TRANSACTION_HASH}'.` }))
      expect(getUnconfirmedTransactionInfoMock).toHaveBeenCalledWith(TRANSACTION_HASH)
      expect(getConfirmedCurrentBlockMock).not.toHaveBeenCalled()
    })

    test('should report pending when the unconfirmed info has no block number', async () => {
      getUnconfirmedTransactionInfoMock.mockResolvedValue({
        id: TRANSACTION_HASH,
        receipt: { result: 'SUCCESS' }
      })

      const info = await account.getTransaction(TRANSACTION_HASH)

      expect(info).toStrictEqual({
        hash: TRANSACTION_HASH,
        finality: 'pending',
        confirmations: null,
        receipt: null
      })
      expect(getConfirmedCurrentBlockMock).not.toHaveBeenCalled()

      expect(getUnconfirmedTransactionInfoMock).toHaveBeenCalledWith(TRANSACTION_HASH)
    })

    test('should report confirmed while the block is not yet solidified', async () => {
      const DUMMY_TRANSACTION_INFO = {
        id: TRANSACTION_HASH,
        blockNumber: 12345,
        fee: 1000,
        receipt: { result: 'SUCCESS' }
      }
      getUnconfirmedTransactionInfoMock.mockResolvedValue(DUMMY_TRANSACTION_INFO)
      getConfirmedCurrentBlockMock.mockResolvedValue({
        block_header: { raw_data: { number: 12340 } }
      })

      const info = await account.getTransaction(TRANSACTION_HASH)

      expect(info).toStrictEqual({
        hash: TRANSACTION_HASH,
        finality: 'confirmed',
        success: true,
        block: 12345,
        fee: 1000n,
        confirmations: 0,
        receipt: DUMMY_TRANSACTION_INFO
      })

      expect(getUnconfirmedTransactionInfoMock).toHaveBeenCalledWith(TRANSACTION_HASH)
      expect(getConfirmedCurrentBlockMock).toHaveBeenCalledWith()
    })

    test('should report final once the block is solidified', async () => {
      getUnconfirmedTransactionInfoMock.mockResolvedValue({
        id: TRANSACTION_HASH,
        blockNumber: 12345,
        fee: 1000,
        receipt: { result: 'SUCCESS' }
      })
      getConfirmedCurrentBlockMock.mockResolvedValue({
        block_header: { raw_data: { number: 12350 } }
      })

      const info = await account.getTransaction(TRANSACTION_HASH)

      expect(info.finality).toBe('final')
      expect(info.confirmations).toBe(6)

      expect(getUnconfirmedTransactionInfoMock).toHaveBeenCalledWith(TRANSACTION_HASH)
      expect(getConfirmedCurrentBlockMock).toHaveBeenCalledWith()
    })

    test('should report success for a plain trx transfer without a receipt result', async () => {
      getUnconfirmedTransactionInfoMock.mockResolvedValue({
        id: TRANSACTION_HASH,
        blockNumber: 12345,
        fee: 1000
      })
      getConfirmedCurrentBlockMock.mockResolvedValue({
        block_header: { raw_data: { number: 12350 } }
      })

      const info = await account.getTransaction(TRANSACTION_HASH)

      expect(info.success).toBe(true)

      expect(getUnconfirmedTransactionInfoMock).toHaveBeenCalledWith(TRANSACTION_HASH)
      expect(getConfirmedCurrentBlockMock).toHaveBeenCalledWith()
    })

    test('should report failure for a reverted contract call', async () => {
      getUnconfirmedTransactionInfoMock.mockResolvedValue({
        id: TRANSACTION_HASH,
        blockNumber: 12345,
        fee: 1000,
        result: 'FAILED',
        receipt: { result: 'REVERT' }
      })
      getConfirmedCurrentBlockMock.mockResolvedValue({
        block_header: { raw_data: { number: 12350 } }
      })

      const info = await account.getTransaction(TRANSACTION_HASH)

      expect(info.finality).toBe('final')
      expect(info.success).toBe(false)

      expect(getUnconfirmedTransactionInfoMock).toHaveBeenCalledWith(TRANSACTION_HASH)
      expect(getConfirmedCurrentBlockMock).toHaveBeenCalledWith()
    })

    test('should fall back to null confirmations when the solidified block is unavailable', async () => {
      getUnconfirmedTransactionInfoMock.mockResolvedValue({
        id: TRANSACTION_HASH,
        blockNumber: 12345,
        fee: 1000,
        receipt: { result: 'SUCCESS' }
      })
      getConfirmedCurrentBlockMock.mockRejectedValue(new Error('unreachable'))

      const info = await account.getTransaction(TRANSACTION_HASH)

      expect(info.finality).toBe('confirmed')
      expect(info.confirmations).toBeNull()

      expect(getUnconfirmedTransactionInfoMock).toHaveBeenCalledWith(TRANSACTION_HASH)
      expect(getConfirmedCurrentBlockMock).toHaveBeenCalledWith()
    })

    test('should throw if the account is not connected to tron web', async () => {
      const disconnectedAccount = new WalletAccountReadOnlyTron(ADDRESS)
      await expect(disconnectedAccount.getTransaction(TRANSACTION_HASH))
        .rejects.toStrictEqual(new ProviderRequiredError('The wallet must be connected to tron web to fetch transactions.'))
    })
  })
})
