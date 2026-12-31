import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals'

import { AssertionError, MaximumFeeExceededError, ProviderError, ProviderErrorReason, ProviderRequiredError } from '@tetherto/wdk-wallet'
import * as bip39 from 'bip39'

import { TronWeb, Trx, utils } from 'tronweb'

const SEED_PHRASE = 'cook voyage document eight skate token alien guide drink uncle term abuse'
const INVALID_SEED_PHRASE = 'invalid seed phrase'
const SEED = bip39.mnemonicToSeedSync(SEED_PHRASE)

const ACCOUNT = {
  path: "m/44'/195'/0'/0/0",
  address: 'TXngH8bVadn9ZWtKBgjKQcqN1GsZ7A1jcb',
  keyPair: {
    privateKey: '5d5645db7db2a3b86435e3ec9b3b2cc670fccef5b6d5705e310b8ac2d8d37633',
    publicKey: '03ebdf0c06e1523a5931e7593e3ac231f5a123b898eb6c02af61aa83b32f8603b0'
  }
}

const MESSAGE = 'Dummy message to sign.'
const MESSAGE_SIGNATURE = '0x67b1e4bb9a9b070cd60776ceab1ff4d7c4d4997bb5b4a71757da646f75d847e6600c22d8d83caa13d42c33099f75ba5ec30390467392aa78a3e5319da6c30e291b'

const TYPED_DATA = {
  domain: {
    name: 'GasFreeController',
    version: 'V1.0.0',
    chainId: '728126428',
    verifyingContract: 'TFFAMQLZybALaLb4uxHA9RBE7pxhUAjF3U'
  },
  types: {
    PermitTransfer: [
      { name: 'token', type: 'address' },
      { name: 'serviceProvider', type: 'address' },
      { name: 'user', type: 'address' },
      { name: 'receiver', type: 'address' },
      { name: 'value', type: 'uint256' },
      { name: 'maxFee', type: 'uint256' },
      { name: 'deadline', type: 'uint256' },
      { name: 'version', type: 'uint256' },
      { name: 'nonce', type: 'uint256' }
    ]
  },
  message: {
    token: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
    serviceProvider: 'TKtWbdzEq5ss9vTS9kwRhBp5mXmBfBns3E',
    user: 'TKtWbdzEq5ss9vTS9kwRhBp5mXmBfBns3E',
    receiver: 'TKtWbdzEq5ss9vTS9kwRhBp5mXmBfBns3E',
    value: '1',
    maxFee: '1',
    deadline: 1,
    version: 1,
    nonce: 0
  }
}
const TYPED_DATA_SIGNATURE = '0x55f6da47fdff8b72a98ce5df22c782654de8fb7ddc07b3485e021723bf642a883e4a28926cb6c2c52e874a2a6f65823d01c870685413866c60654a9912d229ce1b'

const sendRawTransactionMock = jest.fn()
const getAccountMock = jest.fn()
const getAccountResourcesMock = jest.fn()
const getChainParametersMock = jest.fn()
const getCurrentRefBlockParamsMock = jest.fn()

const sendTrxMock = jest.fn()
const triggerSmartContractMock = jest.fn()
const triggerConstantContractMock = jest.fn()
const freezeBalanceV2Mock = jest.fn()

jest.unstable_mockModule('tronweb', () => {
  const TronWebMock = jest.fn().mockImplementation((options) => {
    const provider = new TronWeb(options)

    provider.trx = {
      sendRawTransaction: sendRawTransactionMock,
      getAccount: getAccountMock,
      getAccountResources: getAccountResourcesMock,
      getChainParameters: getChainParametersMock,
      getCurrentRefBlockParams: getCurrentRefBlockParamsMock
    }

    provider.transactionBuilder = {
      sendTrx: sendTrxMock,
      triggerSmartContract: triggerSmartContractMock,
      triggerConstantContract: triggerConstantContractMock,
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

const { WalletAccountTron, WalletAccountReadOnlyTron, DisposalError, ValueError } = await import('../index.js')
const { SeedSignerTron } = await import('../src/signers/index.js')

const BUILT_RAW_DATA = {
  contract: [{
    type: 'TransferContract',
    parameter: {
      value: {
        amount: 1_000_000,
        owner_address: TronWeb.address.toHex(ACCOUNT.address),
        to_address: TronWeb.address.toHex('TAibbFBAkcNioexXTFWKbp65mgLp7JiqHD')
      },
      type_url: 'type.googleapis.com/protocol.TransferContract'
    }
  }],
  ref_block_bytes: '1234',
  ref_block_hash: '0011223344556677',
  expiration: 1700000000000,
  timestamp: 1699999000000
}

const DUMMY_REF_BLOCK_PARAMS = {
  ref_block_bytes: '1234',
  ref_block_hash: '0011223344556677',
  expiration: 1_700_000_060_000,
  timestamp: 1_700_000_000_000
}

// Built by the real tron web, so that its id matches its raw data.
const PERMISSION_UPDATE_TX = {
  txID: 'b6829df6dc08dfa8507e7a049fadcd9db52443120eb8a91099b825d9c674c34f',
  raw_data: {
    contract: [{
      type: 'AccountPermissionUpdateContract',
      parameter: {
        value: {
          owner_address: TronWeb.address.toHex(ACCOUNT.address),
          owner: {
            permission_name: 'owner',
            threshold: 1,
            keys: [{ address: TronWeb.address.toHex(ACCOUNT.address), weight: 1 }]
          },
          actives: [{
            type: 'Active',
            permission_name: 'active',
            threshold: 1,
            operations: '7fff1fc0033e0000000000000000000000000000000000000000000000000000',
            keys: [{ address: TronWeb.address.toHex(ACCOUNT.address), weight: 1 }]
          }]
        },
        type_url: 'type.googleapis.com/protocol.AccountPermissionUpdateContract'
      }
    }],
    ref_block_bytes: '1234',
    ref_block_hash: '0011223344556677',
    expiration: 1700000000000,
    timestamp: 1699999000000
  },
  raw_data_hex: '0a021234220800112233445566774080d095ffbc315ace01082e12c9010a3c747970652e676f6f676c65617069732e636f6d2f70726f746f636f6c2e4163636f756e745065726d697373696f6e557064617465436f6e74726163741288010a1541ef54f621d390f3491946659c31ddb8ef6785dd4712241a056f776e657220013a190a1541ef54f621d390f3491946659c31ddb8ef6785dd471001224908021a06616374697665200132207fff1fc0033e00000000000000000000000000000000000000000000000000003a190a1541ef54f621d390f3491946659c31ddb8ef6785dd47100170c0cbd8febc31'
}

describe('WalletAccountTron', () => {
  let account

  beforeEach(() => {
    jest.clearAllMocks()

    getCurrentRefBlockParamsMock.mockResolvedValue(DUMMY_REF_BLOCK_PARAMS)
    account = new WalletAccountTron(SEED_PHRASE, "0'/0/0", {
      provider: 'https://tron.web.provider/'
    })
  })

  afterEach(() => {
    account.dispose()
  })

  describe('constructor', () => {
    test('should successfully initialize an account for the given seed phrase and path', () => {
      expect(account.path).toBe(ACCOUNT.path)
      expect(account.keyPair).toEqual({
        privateKey: new Uint8Array(Buffer.from(ACCOUNT.keyPair.privateKey, 'hex')),
        publicKey: new Uint8Array(Buffer.from(ACCOUNT.keyPair.publicKey, 'hex'))
      })
    })

    test('should successfully initialize an account for the given seed and path', () => {
      const account = new WalletAccountTron(SEED, "0'/0/0", { provider: 'https://tron.web.provider/' })

      expect(account.path).toBe(ACCOUNT.path)
      expect(account.keyPair).toEqual({
        privateKey: new Uint8Array(Buffer.from(ACCOUNT.keyPair.privateKey, 'hex')),
        publicKey: new Uint8Array(Buffer.from(ACCOUNT.keyPair.publicKey, 'hex'))
      })
    })

    test('should throw if the seed phrase is invalid', () => {
      expect(() => { new WalletAccountTron(INVALID_SEED_PHRASE, "0'/0/0") })
        .toThrow('The seed phrase is invalid.')
    })

    test('should throw if the path is invalid', () => {
      expect(() => { new WalletAccountTron(SEED_PHRASE, "a'/b/c") })
        .toThrow(expect.objectContaining({ constructor: ValueError, message: 'The derivation path is not a valid BIP-32 path.' }))
    })

    test('should default to the first account if only a seed and a config are given', async () => {
      const account = new WalletAccountTron(SEED_PHRASE, { provider: 'https://tron.web.provider/' })

      expect(account.path).toBe(ACCOUNT.path)
      expect(await account.getAddress()).toBe(ACCOUNT.address)
    })

    test('should keep the config if only a seed and a config are given', () => {
      const config = { provider: 'https://tron.web.provider/' }

      const account = new WalletAccountTron(SEED_PHRASE, config)

      expect(account.config).toBe(config)
    })

    test('should default to the first account if only a seed is given', async () => {
      const account = new WalletAccountTron(SEED)

      expect(account.path).toBe(ACCOUNT.path)
      expect(await account.getAddress()).toBe(ACCOUNT.address)
    })

    describe('signer', () => {
      test('should successfully initialize an account for the given signer', async () => {
        const signer = new SeedSignerTron(SEED_PHRASE, ACCOUNT.path)
        const account = new WalletAccountTron(signer, { provider: 'https://tron.web.provider/' })

        expect(account.path).toBe(ACCOUNT.path)
        expect(await account.getAddress()).toBe(ACCOUNT.address)
        expect(account.keyPair).toEqual({
          privateKey: new Uint8Array(Buffer.from(ACCOUNT.keyPair.privateKey, 'hex')),
          publicKey: new Uint8Array(Buffer.from(ACCOUNT.keyPair.publicKey, 'hex'))
        })
      })

      test('should initialize without a config', async () => {
        const account = new WalletAccountTron(new SeedSignerTron(SEED_PHRASE, ACCOUNT.path))

        expect(await account.getAddress()).toBe(ACCOUNT.address)
      })
    })
  })

  describe('fromPrivateKey', () => {
    test('should create an account from a hex private key', async () => {
      const account = WalletAccountTron.fromPrivateKey(ACCOUNT.keyPair.privateKey, { provider: 'https://tron.web.provider/' })

      expect(account.path).toBeNull()
      expect(await account.getAddress()).toBe(ACCOUNT.address)
      expect(account.keyPair).toEqual({
        privateKey: new Uint8Array(Buffer.from(ACCOUNT.keyPair.privateKey, 'hex')),
        publicKey: new Uint8Array(Buffer.from(ACCOUNT.keyPair.publicKey, 'hex'))
      })
    })

    test('should accept a 0x-prefixed private key', () => {
      const account = WalletAccountTron.fromPrivateKey('0x' + ACCOUNT.keyPair.privateKey)

      expect(account.keyPair).toEqual({
        privateKey: new Uint8Array(Buffer.from(ACCOUNT.keyPair.privateKey, 'hex')),
        publicKey: new Uint8Array(Buffer.from(ACCOUNT.keyPair.publicKey, 'hex'))
      })
    })

    test('should wipe the signer it created on dispose', () => {
      const account = WalletAccountTron.fromPrivateKey(ACCOUNT.keyPair.privateKey)

      account.dispose()

      expect(account.keyPair.privateKey).toBeNull()
    })
  })

  describe('disposed', () => {
    test('should be false after construction and true after dispose', () => {
      const account = new WalletAccountTron(SEED_PHRASE, "0'/0/0")

      expect(account.disposed).toBe(false)

      account.dispose()

      expect(account.disposed).toBe(true)
    })

    test.each([
      ['sign', (account) => account.sign('Dummy message to sign.')],
      ['signTypedData', (account) => account.signTypedData(TYPED_DATA)],
      ['signTransaction', (account) => account.signTransaction({ to: RECIPIENT, value: 1 })],
      ['sendTransaction', (account) => account.sendTransaction({ to: RECIPIENT, value: 1 })],
      ['transfer', (account) => account.transfer({ token: RECIPIENT, recipient: RECIPIENT, amount: 1 })],
      ['approve', (account) => account.approve({ token: RECIPIENT, spender: RECIPIENT, amount: 1 })]
    ])('should throw from %s once disposed', async (_, call) => {
      const account = new WalletAccountTron(SEED_PHRASE, "0'/0/0", { provider: 'https://tron.web.provider/' })

      account.dispose()

      await expect(call(account)).rejects.toThrow(expect.objectContaining({ constructor: DisposalError, message: 'The wallet account has been disposed.' }))
    })

    test('should throw a disposal error from approve before checking the provider', async () => {
      const account = new WalletAccountTron(SEED_PHRASE, "0'/0/0")

      account.dispose()

      await expect(account.approve({ token: RECIPIENT, spender: RECIPIENT, amount: 1 }))
        .rejects.toThrow(expect.objectContaining({ constructor: DisposalError, message: 'The wallet account has been disposed.' }))
    })

    test('should still return the address once disposed', async () => {
      const account = new WalletAccountTron(SEED_PHRASE, "0'/0/0")

      account.dispose()

      expect(await account.getAddress()).toBe(ACCOUNT.address)
    })
  })

  describe('signer ownership', () => {
    test('should wipe the signer it built from a seed', () => {
      const account = new WalletAccountTron(SEED_PHRASE, "0'/0/0")
      const { privateKey } = account.keyPair

      account.dispose()

      expect(account.keyPair.privateKey).toBeNull()
      expect(privateKey).toEqual(new Uint8Array(32))
    })

    test('should wipe the signer it built from a raw seed', () => {
      const account = new WalletAccountTron(Uint8Array.from(SEED), "0'/0/0")
      const { privateKey } = account.keyPair

      account.dispose()

      expect(privateKey).toEqual(new Uint8Array(32))
    })

    test('should not wipe a signer supplied by the caller', () => {
      const signer = new SeedSignerTron(SEED_PHRASE, ACCOUNT.path)
      const account = new WalletAccountTron(signer)

      account.dispose()

      expect(signer.disposed).toBe(false)
    })

    test('should still expose the public key of a supplied signer once disposed', () => {
      const signer = new SeedSignerTron(SEED_PHRASE, ACCOUNT.path)
      const account = new WalletAccountTron(signer)

      account.dispose()

      expect(account.keyPair.publicKey).toEqual(signer.keyPair.publicKey)
    })

    test('should dispose an owned signer only once when disposed twice', () => {
      const signer = new SeedSignerTron(SEED_PHRASE, ACCOUNT.path)
      const disposeSpy = jest.spyOn(signer, 'dispose')
      const account = new WalletAccountTron(signer, { shouldWipeSignerOnDisposal: true })
      account.dispose()

      account.dispose()

      expect(disposeSpy).toHaveBeenCalledTimes(1)
    })

    test('should wipe a supplied signer if the account is told to own it', () => {
      const signer = new SeedSignerTron(SEED_PHRASE, ACCOUNT.path)
      const account = new WalletAccountTron(signer, { shouldWipeSignerOnDisposal: true })

      account.dispose()

      expect(signer.disposed).toBe(true)
    })
  })

  describe('sign', () => {
    test('should return the correct signature', async () => {
      const signature = await account.sign(MESSAGE)
      expect(signature).toBe(MESSAGE_SIGNATURE)
    })
  })

  describe('signTypedData', () => {
    test('should return the TIP-712 signature', async () => {
      const signature = await account.signTypedData(TYPED_DATA)

      expect(signature).toBe(TYPED_DATA_SIGNATURE)
    })
  })

  const RECIPIENT = 'TAibbFBAkcNioexXTFWKbp65mgLp7JiqHD'

  const transferTx = (to) => ({
    txID: '00c3473fec7876829fb623fb4ecb26dcb6b7e88cb5832384619bd6e5649eb44f',
    raw_data: {
      contract: [{
        type: 'TransferContract',
        parameter: {
          value: {
            amount: 1_000_000,
            owner_address: TronWeb.address.toHex(ACCOUNT.address),
            to_address: TronWeb.address.toHex(to)
          }
        }
      }]
    },
    raw_data_hex: '0a' + '00'.repeat(100)
  })

  const CONSISTENT_PREBUILT_TX = {
    txID: 'cbc59768e37a8d186165d94cb56579b8c76ec9b78239709c357e5d8ccaa59b38',
    raw_data: {
      contract: [{
        type: 'TransferContract',
        parameter: {
          value: {
            amount: 1_000_000,
            owner_address: '41ef54f621d390f3491946659c31ddb8ef6785dd47',
            to_address: '410834be38ba8d40629cc83de608d0bde149682385'
          },
          type_url: 'type.googleapis.com/protocol.TransferContract'
        }
      }],
      ref_block_bytes: '1234',
      ref_block_hash: '0011223344556677',
      expiration: 1700000000000,
      timestamp: 1699999000000
    },
    raw_data_hex: '0A021234220800112233445566774080D095FFBC315A67080112630A2D747970652E676F6F676C65617069732E636F6D2F70726F746F636F6C2E5472616E73666572436F6E747261637412320A1541EF54F621D390F3491946659C31DDB8EF6785DD471215410834BE38BA8D40629CC83DE608D0BDE14968238518C0843D70C0CBD8FEBC31'
  }
  const CONSISTENT_PREBUILT_SIGNATURE = '90772e79b238b0ce83446675f091e48a5ee7d3e76afcd830d21e91247aa9f7800d91038aaada318c28c6f01a2563a4a29b970bc651c9bdff5e7f70daf9a4f7e101'

  const consistentTransferTx = (value) => {
    const { transaction: utils } = new TronWeb({ fullHost: 'https://tron.web.provider/' }).utils
    const tx = {
      visible: false,
      raw_data: {
        contract: [{
          type: 'TransferContract',
          parameter: { value, type_url: 'type.googleapis.com/protocol.TransferContract' }
        }],
        ref_block_bytes: '1234',
        ref_block_hash: '0011223344556677',
        expiration: 1700000000000,
        timestamp: 1699999000000
      }
    }
    const pb = utils.txJsonToPb(tx)

    return { ...tx, txID: utils.txPbToTxID(pb).replace(/^0x/, ''), raw_data_hex: utils.txPbToRawDataHex(pb) }
  }

  describe('signTransaction', () => {
    test('should throw if the account is not connected to tron web', async () => {
      const disconnected = new WalletAccountTron(SEED_PHRASE, "0'/0/0")

      await expect(disconnected.signTransaction({ to: 'TAibbFBAkcNioexXTFWKbp65mgLp7JiqHD', value: 1_000_000 }))
        .rejects.toStrictEqual(new ProviderRequiredError('The wallet must be connected to tron web to sign transactions.'))
    })

    test('should throw if transaction fee exceeds the transaction max fee configuration', async () => {
      const TRANSACTION = {
        to: 'TAibbFBAkcNioexXTFWKbp65mgLp7JiqHD',
        value: 1_000_000
      }
      const DUMMY_SEND_TRX_RESULT = {
        txID: '00c3473fec7876829fb623fb4ecb26dcb6b7e88cb5832384619bd6e5649eb44f',
        raw_data: BUILT_RAW_DATA,
        raw_data_hex: '0a' + '00'.repeat(100)
      }

      sendTrxMock.mockResolvedValue(DUMMY_SEND_TRX_RESULT)

      getAccountResourcesMock.mockResolvedValue({
        freeNetLimit: 0,
        freeNetUsed: 0,
        NetLimit: 0,
        NetUsed: 0
      })

      getAccountMock.mockResolvedValue({ address: RECIPIENT })

      const accountWithMaxFee = new WalletAccountTron(SEED_PHRASE, "0'/0/0", {
        provider: 'https://tron.web.provider/',
        transactionMaxFee: 100_000n
      })

      await expect(accountWithMaxFee.signTransaction(TRANSACTION))
        .rejects.toStrictEqual(new MaximumFeeExceededError('Exceeded maximum fee cost for transaction operation.'))

      expect(sendTrxMock).toHaveBeenCalledWith(TRANSACTION.to, TRANSACTION.value, ACCOUNT.address, { blockHeader: DUMMY_REF_BLOCK_PARAMS })
      expect(getAccountMock).toHaveBeenCalledWith(TronWeb.address.toHex(TRANSACTION.to))
      expect(getAccountResourcesMock).toHaveBeenCalledWith(ACCOUNT.address)
    })

    test('should throw if a fixed network fee exceeds the transaction max fee configuration', async () => {
      getAccountResourcesMock.mockResolvedValue({ freeNetLimit: 5000, freeNetUsed: 0, NetLimit: 0, NetUsed: 0 })
      getChainParametersMock.mockResolvedValue([{ key: 'getUpdateAccountPermissionFee', value: 100_000_000 }])

      const accountWithMaxFee = new WalletAccountTron(SEED_PHRASE, "0'/0/0", {
        provider: 'https://tron.web.provider/',
        transactionMaxFee: 99_999_999n
      })

      await expect(accountWithMaxFee.signTransaction(PERMISSION_UPDATE_TX))
        .rejects.toStrictEqual(new MaximumFeeExceededError('Exceeded maximum fee cost for transaction operation.'))

      expect(getAccountResourcesMock).toHaveBeenCalledWith(ACCOUNT.address)
    })

    test('should allow a fee exactly equal to transactionMaxFee', async () => {
      const TRANSACTION = {
        to: 'TAibbFBAkcNioexXTFWKbp65mgLp7JiqHD',
        value: 1_000_000
      }
      const DUMMY_SEND_TRX_RESULT = {
        txID: '00c3473fec7876829fb623fb4ecb26dcb6b7e88cb5832384619bd6e5649eb44f',
        raw_data: BUILT_RAW_DATA,
        raw_data_hex: '0a' + '00'.repeat(100)
      }
      const EXPECTED_SIGNATURE = 'e2fbd0590d2a6150952afdcdb8c0b137a8828fe45dacc6f17f552b10234baa9231811488104983c4d4333ad51c90343801aa72e41b1d576719cc798c4c98546100'

      sendTrxMock.mockResolvedValue(DUMMY_SEND_TRX_RESULT)

      getAccountResourcesMock.mockResolvedValue({
        freeNetLimit: 0,
        freeNetUsed: 0,
        NetLimit: 0,
        NetUsed: 0
      })

      getAccountMock.mockResolvedValue({ address: RECIPIENT })

      const accountWithMaxFee = new WalletAccountTron(SEED_PHRASE, "0'/0/0", {
        provider: 'https://tron.web.provider/',
        transactionMaxFee: 245_000n
      })

      const signedTx = await accountWithMaxFee.signTransaction(TRANSACTION)

      expect(signedTx).toEqual({
        ...DUMMY_SEND_TRX_RESULT,
        signature: [EXPECTED_SIGNATURE]
      })

      expect(sendTrxMock).toHaveBeenCalledWith(TRANSACTION.to, TRANSACTION.value, ACCOUNT.address, { blockHeader: DUMMY_REF_BLOCK_PARAMS })
      expect(getAccountMock).toHaveBeenCalledWith(TronWeb.address.toHex(TRANSACTION.to))
      expect(getAccountResourcesMock).toHaveBeenCalledWith(ACCOUNT.address)
    })

    test('should allow a fee below transactionMaxFee', async () => {
      const TRANSACTION = {
        to: 'TAibbFBAkcNioexXTFWKbp65mgLp7JiqHD',
        value: 1_000_000
      }
      const DUMMY_SEND_TRX_RESULT = {
        txID: '00c3473fec7876829fb623fb4ecb26dcb6b7e88cb5832384619bd6e5649eb44f',
        raw_data: BUILT_RAW_DATA,
        raw_data_hex: '0a' + '00'.repeat(100)
      }
      const EXPECTED_SIGNATURE = 'e2fbd0590d2a6150952afdcdb8c0b137a8828fe45dacc6f17f552b10234baa9231811488104983c4d4333ad51c90343801aa72e41b1d576719cc798c4c98546100'

      sendTrxMock.mockResolvedValue(DUMMY_SEND_TRX_RESULT)

      getAccountResourcesMock.mockResolvedValue({
        freeNetLimit: 0,
        freeNetUsed: 0,
        NetLimit: 0,
        NetUsed: 0
      })

      getAccountMock.mockResolvedValue({ address: RECIPIENT })

      const accountWithMaxFee = new WalletAccountTron(SEED_PHRASE, "0'/0/0", {
        provider: 'https://tron.web.provider/',
        transactionMaxFee: 300_000n
      })

      const signedTx = await accountWithMaxFee.signTransaction(TRANSACTION)

      expect(signedTx).toEqual({
        ...DUMMY_SEND_TRX_RESULT,
        signature: [EXPECTED_SIGNATURE]
      })

      expect(sendTrxMock).toHaveBeenCalledWith(TRANSACTION.to, TRANSACTION.value, ACCOUNT.address, { blockHeader: DUMMY_REF_BLOCK_PARAMS })
      expect(getAccountMock).toHaveBeenCalledWith(TronWeb.address.toHex(TRANSACTION.to))
      expect(getAccountResourcesMock).toHaveBeenCalledWith(ACCOUNT.address)
    })

    test('should sign a tronix transfer and return the signed tx', async () => {
      const TRANSACTION = { to: RECIPIENT, value: 1_000_000 }
      const DUMMY_SEND_TRX_RESULT = transferTx(RECIPIENT)
      const EXPECTED_SIGNATURE = 'e2fbd0590d2a6150952afdcdb8c0b137a8828fe45dacc6f17f552b10234baa9231811488104983c4d4333ad51c90343801aa72e41b1d576719cc798c4c98546100'

      sendTrxMock.mockResolvedValue(DUMMY_SEND_TRX_RESULT)

      const signedTx = await account.signTransaction(TRANSACTION)

      expect(signedTx).toEqual({
        ...DUMMY_SEND_TRX_RESULT,
        signature: [EXPECTED_SIGNATURE]
      })

      expect(sendTrxMock).toHaveBeenCalledWith(TRANSACTION.to, TRANSACTION.value, ACCOUNT.address, { blockHeader: DUMMY_REF_BLOCK_PARAMS })
    })

    test('should expire the transaction one minute after a node block that is less than five minutes ahead of the device clock', async () => {
      const TRANSACTION = { to: RECIPIENT, value: 1_000_000 }
      const BLOCK_TIMESTAMP = Date.now() + 240_000

      getCurrentRefBlockParamsMock.mockResolvedValue({ ...DUMMY_REF_BLOCK_PARAMS, timestamp: BLOCK_TIMESTAMP })
      sendTrxMock.mockResolvedValue(transferTx(RECIPIENT))

      await account.signTransaction(TRANSACTION)

      expect(sendTrxMock).toHaveBeenCalledWith(TRANSACTION.to, TRANSACTION.value, ACCOUNT.address, {
        blockHeader: {
          ref_block_bytes: DUMMY_REF_BLOCK_PARAMS.ref_block_bytes,
          ref_block_hash: DUMMY_REF_BLOCK_PARAMS.ref_block_hash,
          expiration: BLOCK_TIMESTAMP + 60_000,
          timestamp: BLOCK_TIMESTAMP
        }
      })
    })

    test('should throw if the node\'s latest block is more than five minutes ahead of the device clock', async () => {
      getCurrentRefBlockParamsMock.mockResolvedValue({ ...DUMMY_REF_BLOCK_PARAMS, timestamp: Date.now() + 360_000 })

      await expect(account.signTransaction({ to: RECIPIENT, value: 1_000_000 }))
        .rejects.toStrictEqual(new AssertionError("The node's latest block is ahead of the device clock."))

      expect(sendTrxMock).not.toHaveBeenCalled()
    })

    test('should build a smart contract call locally and ignore the query options', async () => {
      const CONTRACT = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t'
      const CALL = {
        contractAddress: CONTRACT,
        functionSelector: 'approve(address,uint256)',
        parameters: [{ type: 'address', value: RECIPIENT }, { type: 'uint256', value: 100 }],
        options: { feeLimit: 20_000_000, _isConstant: true, estimateEnergy: true, confirmed: true }
      }
      const DUMMY_TRANSACTION = {
        txID: '12a406f767b30e00b317758aa25fcddc0ff8a329b7cad741dd204676d0e6c5ce',
        raw_data: {
          contract: [{
            type: 'TriggerSmartContract',
            parameter: {
              value: {
                contract_address: TronWeb.address.toHex(CONTRACT),
                owner_address: TronWeb.address.toHex(ACCOUNT.address),
                data: 'deadbeef',
                call_value: 0
              }
            }
          }]
        },
        raw_data_hex: '0a' + '00'.repeat(200)
      }
      const SIGNATURE = 'b4273d17c4b46fb47d59b5aca2b4134cd83e02394a28bc4e86ffda7cbe1a21762b96e3af3d273d7e874153100fb2f1510f7e6579fa5ea9dde9107d4d15e1541100'

      triggerSmartContractMock.mockResolvedValue({ transaction: DUMMY_TRANSACTION })

      const signedTx = await account.signTransaction(CALL)

      expect(signedTx).toEqual({ ...DUMMY_TRANSACTION, signature: [SIGNATURE] })

      expect(triggerSmartContractMock).toHaveBeenCalledWith(
        CONTRACT,
        'approve(address,uint256)',
        { feeLimit: 20_000_000, txLocal: true, blockHeader: DUMMY_REF_BLOCK_PARAMS },
        CALL.parameters,
        TronWeb.address.toHex(ACCOUNT.address)
      )
    })

    test('should sign a consistent prebuilt transaction owned by the account', async () => {
      const signedTx = await account.signTransaction(CONSISTENT_PREBUILT_TX)

      expect(signedTx).toEqual({
        ...CONSISTENT_PREBUILT_TX,
        signature: [CONSISTENT_PREBUILT_SIGNATURE]
      })
    })

    test('should throw if a prebuilt txID does not match its raw data', async () => {
      const tamperedTx = {
        ...CONSISTENT_PREBUILT_TX,
        txID: 'deadbeef'.repeat(8)
      }

      await expect(account.signTransaction(tamperedTx))
        .rejects.toThrow('The transaction id does not match its raw data.')
    })

    test('should throw if a prebuilt transaction omits raw data', async () => {
      const txIdOnly = { txID: 'deadbeef'.repeat(8) }

      await expect(account.signTransaction(txIdOnly))
        .rejects.toThrow('The transaction id does not match its raw data.')
    })

    test('should throw for a prebuilt transaction that omits txID', async () => {
      const withoutTxID = {
        raw_data: CONSISTENT_PREBUILT_TX.raw_data,
        raw_data_hex: CONSISTENT_PREBUILT_TX.raw_data_hex
      }

      await expect(account.signTransaction(withoutTxID))
        .rejects.toThrow('Invalid transaction.')
    })

    test('should refuse a prebuilt transaction that names no owner', async () => {
      const tx = consistentTransferTx({
        to_address: TronWeb.address.toHex(RECIPIENT),
        amount: 1_000_000
      })

      await expect(account.signTransaction(tx))
        .rejects.toThrow('The transaction owner does not match the wallet account address.')
    })

    test('should refuse a prebuilt transaction whose owner is empty', async () => {
      const tx = consistentTransferTx({
        owner_address: '',
        to_address: TronWeb.address.toHex(RECIPIENT),
        amount: 1_000_000
      })

      await expect(account.signTransaction(tx))
        .rejects.toThrow('The transaction owner does not match the wallet account address.')
    })
  })

  describe('quoteSendTransaction', () => {
    test('should quote an already-signed transaction without broadcasting', async () => {
      const RECIPIENT = 'TAibbFBAkcNioexXTFWKbp65mgLp7JiqHD'
      const SIGNED_TX = { ...transferTx(RECIPIENT), signature: ['deadbeef'] }

      getAccountMock.mockResolvedValue({ address: RECIPIENT })

      getAccountResourcesMock.mockResolvedValue({
        freeNetLimit: 5000,
        freeNetUsed: 4900,
        NetLimit: 0,
        NetUsed: 0
      })

      const { fee, activationFee } = await account.quoteSendTransaction(SIGNED_TX)

      expect(sendTrxMock).not.toHaveBeenCalled()
      expect(getAccountMock).toHaveBeenCalledWith(TronWeb.address.toHex(RECIPIENT))

      expect(fee).toBe(245_000n)
      expect(activationFee).toBe(0n)

      expect(getAccountResourcesMock).toHaveBeenCalledWith(ACCOUNT.address)
    })
  })

  describe('sendTransaction', () => {
    test('should throw if a prebuilt txID does not match its raw data', async () => {
      const tamperedTx = {
        ...CONSISTENT_PREBUILT_TX,
        txID: 'deadbeef'.repeat(8)
      }

      await expect(account.sendTransaction(tamperedTx))
        .rejects.toThrow('The transaction id does not match its raw data.')

      expect(sendRawTransactionMock).not.toHaveBeenCalled()
    })

    test('should successfully send a tronix transfer', async () => {
      const TRANSACTION = { to: RECIPIENT, value: 1_000_000 }
      const DUMMY_TX_ID = '00c3473fec7876829fb623fb4ecb26dcb6b7e88cb5832384619bd6e5649eb44f'
      const DUMMY_SEND_TRX_RESULT = transferTx(RECIPIENT)
      const EXPECTED_SIGNATURE = 'e2fbd0590d2a6150952afdcdb8c0b137a8828fe45dacc6f17f552b10234baa9231811488104983c4d4333ad51c90343801aa72e41b1d576719cc798c4c98546100'

      sendTrxMock.mockResolvedValue(DUMMY_SEND_TRX_RESULT)
      sendRawTransactionMock.mockResolvedValue({ result: true, txid: DUMMY_TX_ID })
      getAccountMock.mockResolvedValue({ address: RECIPIENT })
      getAccountResourcesMock.mockResolvedValue({
        freeNetLimit: 5000,
        freeNetUsed: 0,
        NetLimit: 0,
        NetUsed: 0
      })

      const { hash, fee, activationFee } = await account.sendTransaction(TRANSACTION)

      expect(hash).toBe(DUMMY_TX_ID)
      expect(fee).toBe(0n)
      expect(activationFee).toBe(0n)

      expect(sendTrxMock).toHaveBeenCalledWith(TRANSACTION.to, TRANSACTION.value, ACCOUNT.address, { blockHeader: DUMMY_REF_BLOCK_PARAMS })
      expect(getAccountMock).toHaveBeenCalledWith(TronWeb.address.toHex(RECIPIENT))
      expect(getAccountResourcesMock).toHaveBeenCalledWith(ACCOUNT.address)
      expect(sendRawTransactionMock).toHaveBeenCalledWith({
        ...DUMMY_SEND_TRX_RESULT,
        signature: [EXPECTED_SIGNATURE]
      })
    })

    test('should throw if the node refuses the broadcast', async () => {
      sendTrxMock.mockResolvedValue(transferTx(RECIPIENT))
      sendRawTransactionMock.mockResolvedValue({ code: 'CONTRACT_VALIDATE_ERROR', txid: 'abc123def456', message: '42616c616e6365206973206e6f742073756666696369656e742e' })
      getAccountMock.mockResolvedValue({ address: RECIPIENT })
      getAccountResourcesMock.mockResolvedValue({ freeNetLimit: 5000, freeNetUsed: 0, NetLimit: 0, NetUsed: 0 })

      await expect(account.sendTransaction({ to: RECIPIENT, value: 1_000_000 }))
        .rejects.toStrictEqual(new ProviderError('The node refused the transaction (CONTRACT_VALIDATE_ERROR): Balance is not sufficient.', { reason: ProviderErrorReason.INTERNAL_SERVER_ERROR }))
    })

    test('should throw with the node\'s plain text reason if the node refuses the broadcast', async () => {
      sendTrxMock.mockResolvedValue(transferTx(RECIPIENT))
      sendRawTransactionMock.mockResolvedValue({ code: 'CONTRACT_VALIDATE_ERROR', txid: 'abc123def456', message: 'Balance is not sufficient.' })
      getAccountMock.mockResolvedValue({ address: RECIPIENT })
      getAccountResourcesMock.mockResolvedValue({ freeNetLimit: 5000, freeNetUsed: 0, NetLimit: 0, NetUsed: 0 })

      await expect(account.sendTransaction({ to: RECIPIENT, value: 1_000_000 }))
        .rejects.toStrictEqual(new ProviderError('The node refused the transaction (CONTRACT_VALIDATE_ERROR): Balance is not sufficient.', { reason: ProviderErrorReason.INTERNAL_SERVER_ERROR }))
    })

    test('should return the hash if the node already holds the transaction', async () => {
      const DUMMY_SEND_TRX_RESULT = transferTx(RECIPIENT)

      sendTrxMock.mockResolvedValue(DUMMY_SEND_TRX_RESULT)
      sendRawTransactionMock.mockResolvedValue({ code: 'DUP_TRANSACTION_ERROR', txid: 'dummy-node-tx-id', message: '5472616e73616374696f6e20616c7265616479206578697374732e' })
      getAccountMock.mockResolvedValue({ address: RECIPIENT })
      getAccountResourcesMock.mockResolvedValue({ freeNetLimit: 5000, freeNetUsed: 0, NetLimit: 0, NetUsed: 0 })

      const { hash, fee, activationFee } = await account.sendTransaction({ to: RECIPIENT, value: 1_000_000 })

      expect(hash).toBe(DUMMY_SEND_TRX_RESULT.txID)
      expect(fee).toBe(0n)
      expect(activationFee).toBe(0n)
    })

    test('should throw if the node fails to process the broadcast', async () => {
      sendTrxMock.mockResolvedValue(transferTx(RECIPIENT))
      sendRawTransactionMock.mockResolvedValue({ Error: 'class java.lang.NullPointerException : null' })
      getAccountMock.mockResolvedValue({ address: RECIPIENT })
      getAccountResourcesMock.mockResolvedValue({ freeNetLimit: 5000, freeNetUsed: 0, NetLimit: 0, NetUsed: 0 })

      await expect(account.sendTransaction({ to: RECIPIENT, value: 1_000_000 }))
        .rejects.toStrictEqual(new ProviderError('The node refused the transaction (class java.lang.NullPointerException : null).', { reason: ProviderErrorReason.INTERNAL_SERVER_ERROR }))
    })

    test('should successfully send a smart contract call', async () => {
      const CONTRACT = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t'
      const CALL = {
        contractAddress: CONTRACT,
        functionSelector: 'approve(address,uint256)',
        parameters: [{ type: 'address', value: RECIPIENT }, { type: 'uint256', value: 100 }],
        options: { feeLimit: 15_000_000 }
      }
      const DUMMY_TX_ID = '12a406f767b30e00b317758aa25fcddc0ff8a329b7cad741dd204676d0e6c5ce'
      const DUMMY_TRANSACTION = {
        txID: '12a406f767b30e00b317758aa25fcddc0ff8a329b7cad741dd204676d0e6c5ce',
        raw_data: {
          contract: [{
            type: 'TriggerSmartContract',
            parameter: {
              value: {
                contract_address: TronWeb.address.toHex(CONTRACT),
                owner_address: TronWeb.address.toHex(ACCOUNT.address),
                data: 'deadbeef',
                call_value: 0
              }
            }
          }]
        },
        raw_data_hex: '0a' + '00'.repeat(200)
      }
      const SIGNATURE = 'b4273d17c4b46fb47d59b5aca2b4134cd83e02394a28bc4e86ffda7cbe1a21762b96e3af3d273d7e874153100fb2f1510f7e6579fa5ea9dde9107d4d15e1541100'
      // energy_used (10000) * energy price (420) = 4,200,000 SUN; bandwidth covered by the free limit
      const EXPECTED_FEE = 4_200_000n

      triggerSmartContractMock.mockResolvedValue({ transaction: DUMMY_TRANSACTION })

      triggerConstantContractMock.mockResolvedValue({ energy_used: 10000 })
      sendRawTransactionMock.mockResolvedValue({ result: true, txid: DUMMY_TX_ID })
      getAccountResourcesMock.mockResolvedValue({
        freeNetLimit: 5000,
        freeNetUsed: 0,
        NetLimit: 0,
        NetUsed: 0,
        EnergyLimit: 0,
        EnergyUsed: 0
      })
      getChainParametersMock.mockResolvedValue([{ key: 'getEnergyFee', value: 420 }])

      const { hash, fee, activationFee } = await account.sendTransaction(CALL)

      expect(hash).toBe(DUMMY_TX_ID)
      expect(fee).toBe(EXPECTED_FEE)
      expect(activationFee).toBe(0n)

      expect(triggerSmartContractMock).toHaveBeenCalledWith(
        CONTRACT,
        'approve(address,uint256)',
        { feeLimit: 15_000_000, txLocal: true, blockHeader: DUMMY_REF_BLOCK_PARAMS },
        CALL.parameters,
        TronWeb.address.toHex(ACCOUNT.address)
      )
      expect(sendRawTransactionMock).toHaveBeenCalledWith({ ...DUMMY_TRANSACTION, signature: [SIGNATURE] })

      expect(triggerConstantContractMock).toHaveBeenCalledWith(TronWeb.address.toHex(CONTRACT), '', { input: 'deadbeef', callValue: 0 }, [], TronWeb.address.toHex(ACCOUNT.address))
      expect(getAccountResourcesMock).toHaveBeenCalledWith(ACCOUNT.address)
      expect(getChainParametersMock).toHaveBeenCalledWith()
    })

    test('should successfully send a pre-built transaction', async () => {
      const PREBUILT = {
        txID: 'fa99c9a1f545f95246b98dba67211a62726f1204e60541ed7d00bae880b47e11',
        raw_data: {
          contract: [{
            type: 'FreezeBalanceV2Contract',
            parameter: {
              value: { owner_address: TronWeb.address.toHex(ACCOUNT.address), frozen_balance: 10_000_000, resource: 'ENERGY' },
              type_url: 'type.googleapis.com/protocol.FreezeBalanceV2Contract'
            }
          }],
          ref_block_bytes: '1234',
          ref_block_hash: '0011223344556677',
          expiration: 1700000000000,
          timestamp: 1699999000000
        },
        raw_data_hex: '0A021234220800112233445566774080D095FFBC315A5A083612560A34747970652E676F6F676C65617069732E636F6D2F70726F746F636F6C2E467265657A6542616C616E63655632436F6E7472616374121E0A1541EF54F621D390F3491946659C31DDB8EF6785DD471080ADE204180170C0CBD8FEBC31'
      }
      const SIGNATURE = '35e63169bc6ac6ea82e1df9d1f70e1f90c820a01ce1ff14dce0a28efb66522aa1851011b8a2ce0488e50d0524c2d128b014ab55580d5ba5a238d9a65d6e5479700'
      const EXPECTED_FEE = 264_000n

      sendRawTransactionMock.mockResolvedValue({ result: true, txid: 'fa99c9a1f545f95246b98dba67211a62726f1204e60541ed7d00bae880b47e11' })
      getAccountResourcesMock.mockResolvedValue({ freeNetLimit: 0, freeNetUsed: 0, NetLimit: 0, NetUsed: 0 })

      const { hash, fee, activationFee } = await account.sendTransaction(PREBUILT)

      expect(hash).toBe(PREBUILT.txID)
      expect(fee).toBe(EXPECTED_FEE)
      expect(activationFee).toBe(0n)
      expect(triggerConstantContractMock).not.toHaveBeenCalled()
      expect(sendRawTransactionMock).toHaveBeenCalledWith({ ...PREBUILT, signature: [SIGNATURE] })

      expect(getAccountResourcesMock).toHaveBeenCalledWith(ACCOUNT.address)
    })

    test('should throw if the transaction owner does not match the account', async () => {
      const PREBUILT = {
        txID: 'c12e3bb6f52ad6310564fa394cfef8d9818b56b9d3db68f0a7125f8c8fcf83b0',
        raw_data: {
          contract: [{
            type: 'FreezeBalanceV2Contract',
            parameter: {
              value: { owner_address: TronWeb.address.toHex(RECIPIENT), frozen_balance: 10_000_000, resource: 'ENERGY' },
              type_url: 'type.googleapis.com/protocol.FreezeBalanceV2Contract'
            }
          }],
          ref_block_bytes: '1234',
          ref_block_hash: '0011223344556677',
          expiration: 1700000000000,
          timestamp: 1699999000000
        },
        raw_data_hex: '0A021234220800112233445566774080D095FFBC315A5A083612560A34747970652E676F6F676C65617069732E636F6D2F70726F746F636F6C2E467265657A6542616C616E63655632436F6E7472616374121E0A15410834BE38BA8D40629CC83DE608D0BDE1496823851080ADE204180170C0CBD8FEBC31'
      }

      await expect(account.sendTransaction(PREBUILT))
        .rejects.toThrow('The transaction owner does not match the wallet account address.')
      expect(sendRawTransactionMock).not.toHaveBeenCalled()
    })

    test('should broadcast an already-signed transaction', async () => {
      const RECIPIENT = 'TAibbFBAkcNioexXTFWKbp65mgLp7JiqHD'
      const DUMMY_TX_ID = '00c3473fec7876829fb623fb4ecb26dcb6b7e88cb5832384619bd6e5649eb44f'
      const SIGNED_TX = {
        txID: '00c3473fec7876829fb623fb4ecb26dcb6b7e88cb5832384619bd6e5649eb44f',
        raw_data_hex: '0a' + '00'.repeat(100),
        raw_data: {
          contract: [{ parameter: { value: { to_address: TronWeb.address.toHex(RECIPIENT) } } }]
        },
        signature: ['deadbeef']
      }

      sendRawTransactionMock.mockResolvedValue({ result: true, txid: DUMMY_TX_ID })

      getAccountResourcesMock.mockResolvedValue({
        freeNetLimit: 5000,
        freeNetUsed: 0,
        NetLimit: 0,
        NetUsed: 0
      })

      const { hash, fee, activationFee } = await account.sendTransaction(SIGNED_TX)

      expect(hash).toBe(DUMMY_TX_ID)
      expect(fee).toBe(0n)
      expect(activationFee).toBe(0n)

      expect(sendRawTransactionMock).toHaveBeenCalledWith(SIGNED_TX)
      expect(sendTrxMock).not.toHaveBeenCalled()

      expect(getAccountResourcesMock).toHaveBeenCalledWith(ACCOUNT.address)
    })

    test('should throw if transaction fee exceeds the transaction max fee configuration', async () => {
      const TRANSACTION = {
        to: 'TAibbFBAkcNioexXTFWKbp65mgLp7JiqHD',
        value: 1_000_000
      }
      const DUMMY_SEND_TRX_RESULT = {
        txID: '00c3473fec7876829fb623fb4ecb26dcb6b7e88cb5832384619bd6e5649eb44f',
        raw_data: BUILT_RAW_DATA,
        raw_data_hex: '0a' + '00'.repeat(100)
      }

      sendTrxMock.mockResolvedValue(DUMMY_SEND_TRX_RESULT)

      getAccountMock.mockResolvedValue({ address: TRANSACTION.to })

      getAccountResourcesMock.mockResolvedValue({
        freeNetLimit: 0,
        freeNetUsed: 0,
        NetLimit: 0,
        NetUsed: 0
      })

      const accountWithMaxFee = new WalletAccountTron(SEED_PHRASE, "0'/0/0", {
        provider: 'https://tron.web.provider/',
        transactionMaxFee: 100_000n
      })

      await expect(accountWithMaxFee.sendTransaction(TRANSACTION))
        .rejects.toStrictEqual(new MaximumFeeExceededError('Exceeded maximum fee cost for transaction operation.'))

      expect(sendTrxMock).toHaveBeenCalledWith(TRANSACTION.to, TRANSACTION.value, ACCOUNT.address, { blockHeader: DUMMY_REF_BLOCK_PARAMS })
      expect(getAccountMock).toHaveBeenCalledWith(TronWeb.address.toHex(TRANSACTION.to))
      expect(getAccountResourcesMock).toHaveBeenCalledWith(ACCOUNT.address)
    })

    test('should throw if a fixed network fee exceeds the transaction max fee configuration', async () => {
      getAccountResourcesMock.mockResolvedValue({ freeNetLimit: 5000, freeNetUsed: 0, NetLimit: 0, NetUsed: 0 })
      getChainParametersMock.mockResolvedValue([{ key: 'getUpdateAccountPermissionFee', value: 100_000_000 }])

      const accountWithMaxFee = new WalletAccountTron(SEED_PHRASE, "0'/0/0", {
        provider: 'https://tron.web.provider/',
        transactionMaxFee: 99_999_999n
      })

      await expect(accountWithMaxFee.sendTransaction(PERMISSION_UPDATE_TX))
        .rejects.toStrictEqual(new MaximumFeeExceededError('Exceeded maximum fee cost for transaction operation.'))

      expect(getAccountResourcesMock).toHaveBeenCalledWith(ACCOUNT.address)
      expect(sendRawTransactionMock).not.toHaveBeenCalled()
    })

    test('should throw if the multi-signature fee exceeds the transaction max fee configuration', async () => {
      const SIGNED_TX = { ...PERMISSION_UPDATE_TX, signature: ['deadbeef', 'cafebabe'] }

      getAccountResourcesMock.mockResolvedValue({ freeNetLimit: 5000, freeNetUsed: 0, NetLimit: 0, NetUsed: 0 })
      getChainParametersMock.mockResolvedValue([
        { key: 'getUpdateAccountPermissionFee', value: 100_000_000 },
        { key: 'getMultiSignFee', value: 1_000_000 }
      ])

      const accountWithMaxFee = new WalletAccountTron(SEED_PHRASE, "0'/0/0", {
        provider: 'https://tron.web.provider/',
        transactionMaxFee: 100_000_000n
      })

      await expect(accountWithMaxFee.sendTransaction(SIGNED_TX))
        .rejects.toStrictEqual(new MaximumFeeExceededError('Exceeded maximum fee cost for transaction operation.'))

      expect(getAccountResourcesMock).toHaveBeenCalledWith(ACCOUNT.address)
      expect(sendRawTransactionMock).not.toHaveBeenCalled()
    })

    test('should allow a fee exactly equal to transactionMaxFee', async () => {
      const TRANSACTION = {
        to: 'TAibbFBAkcNioexXTFWKbp65mgLp7JiqHD',
        value: 1_000_000
      }
      const DUMMY_TX_ID = '00c3473fec7876829fb623fb4ecb26dcb6b7e88cb5832384619bd6e5649eb44f'
      const DUMMY_SEND_TRX_RESULT = {
        txID: '00c3473fec7876829fb623fb4ecb26dcb6b7e88cb5832384619bd6e5649eb44f',
        raw_data: BUILT_RAW_DATA,
        raw_data_hex: '0a' + '00'.repeat(100)
      }

      sendTrxMock.mockResolvedValue(DUMMY_SEND_TRX_RESULT)
      sendRawTransactionMock.mockResolvedValue({ result: true, txid: DUMMY_TX_ID })

      getAccountMock.mockResolvedValue({ address: TRANSACTION.to })

      getAccountResourcesMock.mockResolvedValue({
        freeNetLimit: 0,
        freeNetUsed: 0,
        NetLimit: 0,
        NetUsed: 0
      })

      const accountWithMaxFee = new WalletAccountTron(SEED_PHRASE, "0'/0/0", {
        provider: 'https://tron.web.provider/',
        transactionMaxFee: 245_000n
      })

      const { hash, fee, activationFee } = await accountWithMaxFee.sendTransaction(TRANSACTION)

      expect(hash).toBe(DUMMY_TX_ID)
      expect(fee).toBe(245_000n)
      expect(activationFee).toBe(0n)

      expect(sendTrxMock).toHaveBeenCalledWith(TRANSACTION.to, TRANSACTION.value, ACCOUNT.address, { blockHeader: DUMMY_REF_BLOCK_PARAMS })
      expect(getAccountMock).toHaveBeenCalledWith(TronWeb.address.toHex(TRANSACTION.to))
      expect(getAccountResourcesMock).toHaveBeenCalledWith(ACCOUNT.address)
      expect(sendRawTransactionMock).toHaveBeenCalledWith({ ...DUMMY_SEND_TRX_RESULT, signature: ['e2fbd0590d2a6150952afdcdb8c0b137a8828fe45dacc6f17f552b10234baa9231811488104983c4d4333ad51c90343801aa72e41b1d576719cc798c4c98546100'] })
    })

    test('should allow a fee below transactionMaxFee', async () => {
      const TRANSACTION = {
        to: 'TAibbFBAkcNioexXTFWKbp65mgLp7JiqHD',
        value: 1_000_000
      }
      const DUMMY_TX_ID = '00c3473fec7876829fb623fb4ecb26dcb6b7e88cb5832384619bd6e5649eb44f'
      const DUMMY_SEND_TRX_RESULT = {
        txID: '00c3473fec7876829fb623fb4ecb26dcb6b7e88cb5832384619bd6e5649eb44f',
        raw_data: BUILT_RAW_DATA,
        raw_data_hex: '0a' + '00'.repeat(100)
      }

      sendTrxMock.mockResolvedValue(DUMMY_SEND_TRX_RESULT)
      sendRawTransactionMock.mockResolvedValue({ result: true, txid: DUMMY_TX_ID })

      getAccountMock.mockResolvedValue({ address: TRANSACTION.to })

      getAccountResourcesMock.mockResolvedValue({
        freeNetLimit: 0,
        freeNetUsed: 0,
        NetLimit: 0,
        NetUsed: 0
      })

      const accountWithMaxFee = new WalletAccountTron(SEED_PHRASE, "0'/0/0", {
        provider: 'https://tron.web.provider/',
        transactionMaxFee: 300_000n
      })

      const { hash, fee, activationFee } = await accountWithMaxFee.sendTransaction(TRANSACTION)

      expect(hash).toBe(DUMMY_TX_ID)
      expect(fee).toBe(245_000n)
      expect(activationFee).toBe(0n)

      expect(sendTrxMock).toHaveBeenCalledWith(TRANSACTION.to, TRANSACTION.value, ACCOUNT.address, { blockHeader: DUMMY_REF_BLOCK_PARAMS })
      expect(getAccountMock).toHaveBeenCalledWith(TronWeb.address.toHex(TRANSACTION.to))
      expect(getAccountResourcesMock).toHaveBeenCalledWith(ACCOUNT.address)
      expect(sendRawTransactionMock).toHaveBeenCalledWith({ ...DUMMY_SEND_TRX_RESULT, signature: ['e2fbd0590d2a6150952afdcdb8c0b137a8828fe45dacc6f17f552b10234baa9231811488104983c4d4333ad51c90343801aa72e41b1d576719cc798c4c98546100'] })
    })

    test('should throw if the account is not connected to tron web', async () => {
      const disconnected = new WalletAccountTron(SEED_PHRASE, "0'/0/0")
      await expect(disconnected.sendTransaction({ to: RECIPIENT, value: 1000 }))
        .rejects.toStrictEqual(new ProviderRequiredError('The wallet must be connected to tron web to send transactions.'))
    })
  })

  describe('transfer', () => {
    test('should successfully transfer tokens', async () => {
      const TRANSFER = {
        token: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
        recipient: 'TAibbFBAkcNioexXTFWKbp65mgLp7JiqHD',
        amount: 100_000_000
      }
      const DUMMY_TX_ID = '12a406f767b30e00b317758aa25fcddc0ff8a329b7cad741dd204676d0e6c5ce'

      triggerConstantContractMock.mockResolvedValue({
        constant_result: ['0000000000000000000000000000000000000000000000000000000000000064'],
        energy_used: 10000,
        transaction: {
          raw_data_hex: '0a' + '00'.repeat(200)
        }
      })

      const DUMMY_TRIGGER_SMART_CONTRACT_RESULT = {
        txID: '12a406f767b30e00b317758aa25fcddc0ff8a329b7cad741dd204676d0e6c5ce',
        raw_data_hex: '0a' + '00'.repeat(200)
      }
      const EXPECTED_SIGNATURE = 'b4273d17c4b46fb47d59b5aca2b4134cd83e02394a28bc4e86ffda7cbe1a21762b96e3af3d273d7e874153100fb2f1510f7e6579fa5ea9dde9107d4d15e1541100'

      triggerSmartContractMock.mockResolvedValue({
        transaction: DUMMY_TRIGGER_SMART_CONTRACT_RESULT
      })

      sendRawTransactionMock.mockResolvedValue({ result: true, txid: DUMMY_TX_ID })

      getAccountResourcesMock.mockResolvedValue({
        freeNetLimit: 5000,
        freeNetUsed: 0,
        NetLimit: 0,
        NetUsed: 0,
        EnergyLimit: 0,
        EnergyUsed: 0
      })

      getChainParametersMock.mockResolvedValue([
        { key: 'getEnergyFee', value: 420 }
      ])

      const { hash, fee, activationFee } = await account.transfer(TRANSFER)

      expect(hash).toBe(DUMMY_TX_ID)
      expect(fee).toBe(4_200_000n)
      expect(activationFee).toBe(undefined)

      expect(triggerConstantContractMock).toHaveBeenCalledWith(
        TRANSFER.token,
        'transfer(address,uint256)',
        {},
        [
          { type: 'address', value: TronWeb.address.toHex(TRANSFER.recipient) },
          { type: 'uint256', value: TRANSFER.amount }
        ],
        TronWeb.address.toHex(ACCOUNT.address)
      )

      expect(getAccountResourcesMock).toHaveBeenCalledWith(ACCOUNT.address)
      expect(getChainParametersMock).toHaveBeenCalled()

      expect(triggerSmartContractMock).toHaveBeenCalledWith(
        TRANSFER.token,
        'transfer(address,uint256)',
        {
          feeLimit: 15_000_000,
          callValue: 0,
          txLocal: true,
          blockHeader: DUMMY_REF_BLOCK_PARAMS
        },
        [
          { type: 'address', value: TronWeb.address.toHex(TRANSFER.recipient) },
          { type: 'uint256', value: TRANSFER.amount }
        ],
        TronWeb.address.toHex(ACCOUNT.address)
      )

      expect(sendRawTransactionMock).toHaveBeenCalledWith({
        ...DUMMY_TRIGGER_SMART_CONTRACT_RESULT,
        signature: [EXPECTED_SIGNATURE]
      })
      expect(getAccountResourcesMock).toHaveBeenCalledWith(ACCOUNT.address)
    })

    test('should sign the default fee limit when staked energy covers the call', async () => {
      const TRANSFER = {
        token: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
        recipient: 'TAibbFBAkcNioexXTFWKbp65mgLp7JiqHD',
        amount: 100_000_000
      }
      const DUMMY_TX_ID = 'xyz789abc123'
      const DUMMY_TRIGGER_SMART_CONTRACT_RESULT = {
        txID: '12a406f767b30e00b317758aa25fcddc0ff8a329b7cad741dd204676d0e6c5ce',
        raw_data_hex: '0a' + '00'.repeat(200)
      }
      const EXPECTED_SIGNATURE = 'b4273d17c4b46fb47d59b5aca2b4134cd83e02394a28bc4e86ffda7cbe1a21762b96e3af3d273d7e874153100fb2f1510f7e6579fa5ea9dde9107d4d15e1541100'
      triggerConstantContractMock.mockResolvedValue({
        constant_result: ['0000000000000000000000000000000000000000000000000000000000000064'],
        energy_used: 10000,
        transaction: { raw_data_hex: '0a' + '00'.repeat(200) }
      })
      triggerSmartContractMock.mockResolvedValue({ transaction: DUMMY_TRIGGER_SMART_CONTRACT_RESULT })
      sendRawTransactionMock.mockResolvedValue({ result: true, txid: DUMMY_TX_ID })
      getAccountResourcesMock.mockResolvedValue({
        freeNetLimit: 0,
        freeNetUsed: 0,
        NetLimit: 0,
        NetUsed: 0,
        EnergyLimit: 10000,
        EnergyUsed: 0
      })
      getChainParametersMock.mockResolvedValue([{ key: 'getEnergyFee', value: 420 }])

      const { hash, fee } = await account.transfer(TRANSFER)

      expect(hash).toBe(DUMMY_TRIGGER_SMART_CONTRACT_RESULT.txID)
      expect(fee).toBe(345_000n)

      expect(triggerSmartContractMock).toHaveBeenCalledWith(
        TRANSFER.token,
        'transfer(address,uint256)',
        { feeLimit: 15_000_000, callValue: 0, txLocal: true, blockHeader: DUMMY_REF_BLOCK_PARAMS },
        [
          { type: 'address', value: TronWeb.address.toHex(TRANSFER.recipient) },
          { type: 'uint256', value: TRANSFER.amount }
        ],
        TronWeb.address.toHex(ACCOUNT.address)
      )
      expect(sendRawTransactionMock).toHaveBeenCalledWith({
        ...DUMMY_TRIGGER_SMART_CONTRACT_RESULT,
        signature: [EXPECTED_SIGNATURE]
      })
    })

    test('should sign the full energy cost as the fee limit when it exceeds the default', async () => {
      const TRANSFER = {
        token: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
        recipient: 'TAibbFBAkcNioexXTFWKbp65mgLp7JiqHD',
        amount: 100_000_000
      }
      const DUMMY_TX_ID = 'xyz789abc123'
      const DUMMY_TRIGGER_SMART_CONTRACT_RESULT = {
        txID: '12a406f767b30e00b317758aa25fcddc0ff8a329b7cad741dd204676d0e6c5ce',
        raw_data_hex: '0a' + '00'.repeat(200)
      }
      const EXPECTED_SIGNATURE = 'b4273d17c4b46fb47d59b5aca2b4134cd83e02394a28bc4e86ffda7cbe1a21762b96e3af3d273d7e874153100fb2f1510f7e6579fa5ea9dde9107d4d15e1541100'
      triggerConstantContractMock.mockResolvedValue({
        constant_result: ['0000000000000000000000000000000000000000000000000000000000000064'],
        energy_used: 50000,
        transaction: { raw_data_hex: '0a' + '00'.repeat(200) }
      })
      triggerSmartContractMock.mockResolvedValue({ transaction: DUMMY_TRIGGER_SMART_CONTRACT_RESULT })
      sendRawTransactionMock.mockResolvedValue({ result: true, txid: DUMMY_TX_ID })
      getAccountResourcesMock.mockResolvedValue({
        freeNetLimit: 0,
        freeNetUsed: 0,
        NetLimit: 0,
        NetUsed: 0,
        EnergyLimit: 0,
        EnergyUsed: 0
      })
      getChainParametersMock.mockResolvedValue([{ key: 'getEnergyFee', value: 420 }])

      const { hash, fee } = await account.transfer(TRANSFER)

      expect(hash).toBe(DUMMY_TRIGGER_SMART_CONTRACT_RESULT.txID)
      expect(fee).toBe(21_345_000n)

      expect(triggerSmartContractMock).toHaveBeenCalledWith(
        TRANSFER.token,
        'transfer(address,uint256)',
        { feeLimit: 21_000_000, callValue: 0, txLocal: true, blockHeader: DUMMY_REF_BLOCK_PARAMS },
        [
          { type: 'address', value: TronWeb.address.toHex(TRANSFER.recipient) },
          { type: 'uint256', value: TRANSFER.amount }
        ],
        TronWeb.address.toHex(ACCOUNT.address)
      )
      expect(sendRawTransactionMock).toHaveBeenCalledWith({
        ...DUMMY_TRIGGER_SMART_CONTRACT_RESULT,
        signature: [EXPECTED_SIGNATURE]
      })
    })

    test('should sign the full energy cost as the fee limit when staked energy covers the call and no max fee is set', async () => {
      const TRANSFER = {
        token: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
        recipient: 'TAibbFBAkcNioexXTFWKbp65mgLp7JiqHD',
        amount: 100_000_000
      }
      const DUMMY_TX_ID = 'xyz789abc123'
      const DUMMY_TRIGGER_SMART_CONTRACT_RESULT = {
        txID: '12a406f767b30e00b317758aa25fcddc0ff8a329b7cad741dd204676d0e6c5ce',
        raw_data_hex: '0a' + '00'.repeat(200)
      }
      const EXPECTED_SIGNATURE = 'b4273d17c4b46fb47d59b5aca2b4134cd83e02394a28bc4e86ffda7cbe1a21762b96e3af3d273d7e874153100fb2f1510f7e6579fa5ea9dde9107d4d15e1541100'
      triggerConstantContractMock.mockResolvedValue({
        constant_result: ['0000000000000000000000000000000000000000000000000000000000000064'],
        energy_used: 50000,
        transaction: { raw_data_hex: '0a' + '00'.repeat(200) }
      })
      triggerSmartContractMock.mockResolvedValue({ transaction: DUMMY_TRIGGER_SMART_CONTRACT_RESULT })
      sendRawTransactionMock.mockResolvedValue({ result: true, txid: DUMMY_TX_ID })
      getAccountResourcesMock.mockResolvedValue({
        freeNetLimit: 0,
        freeNetUsed: 0,
        NetLimit: 0,
        NetUsed: 0,
        EnergyLimit: 50000,
        EnergyUsed: 0
      })
      getChainParametersMock.mockResolvedValue([{ key: 'getEnergyFee', value: 420 }])

      const { hash, fee } = await account.transfer(TRANSFER)

      expect(hash).toBe(DUMMY_TRIGGER_SMART_CONTRACT_RESULT.txID)
      expect(fee).toBe(345_000n)

      expect(triggerSmartContractMock).toHaveBeenCalledWith(
        TRANSFER.token,
        'transfer(address,uint256)',
        { feeLimit: 21_000_000, callValue: 0, txLocal: true, blockHeader: DUMMY_REF_BLOCK_PARAMS },
        [
          { type: 'address', value: TronWeb.address.toHex(TRANSFER.recipient) },
          { type: 'uint256', value: TRANSFER.amount }
        ],
        TronWeb.address.toHex(ACCOUNT.address)
      )
      expect(sendRawTransactionMock).toHaveBeenCalledWith({
        ...DUMMY_TRIGGER_SMART_CONTRACT_RESULT,
        signature: [EXPECTED_SIGNATURE]
      })
    })

    test('should sign the transfer max fee less the bandwidth cost as the fee limit when staked energy covers the call', async () => {
      const TRANSFER = {
        token: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
        recipient: 'TAibbFBAkcNioexXTFWKbp65mgLp7JiqHD',
        amount: 100_000_000
      }
      const DUMMY_TX_ID = 'xyz789abc123'
      const DUMMY_TRIGGER_SMART_CONTRACT_RESULT = {
        txID: '12a406f767b30e00b317758aa25fcddc0ff8a329b7cad741dd204676d0e6c5ce',
        raw_data_hex: '0a' + '00'.repeat(200)
      }
      const EXPECTED_SIGNATURE = 'b4273d17c4b46fb47d59b5aca2b4134cd83e02394a28bc4e86ffda7cbe1a21762b96e3af3d273d7e874153100fb2f1510f7e6579fa5ea9dde9107d4d15e1541100'
      const accountWithMaxFee = new WalletAccountTron(SEED_PHRASE, "0'/0/0", {
        provider: 'https://tron.web.provider/',
        transferMaxFee: 5_000_000n
      })

      triggerConstantContractMock.mockResolvedValue({
        constant_result: ['0000000000000000000000000000000000000000000000000000000000000064'],
        energy_used: 10000,
        transaction: { raw_data_hex: '0a' + '00'.repeat(200) }
      })
      triggerSmartContractMock.mockResolvedValue({ transaction: DUMMY_TRIGGER_SMART_CONTRACT_RESULT })
      sendRawTransactionMock.mockResolvedValue({ result: true, txid: DUMMY_TX_ID })
      getAccountResourcesMock.mockResolvedValue({
        freeNetLimit: 0,
        freeNetUsed: 0,
        NetLimit: 0,
        NetUsed: 0,
        EnergyLimit: 10000,
        EnergyUsed: 0
      })
      getChainParametersMock.mockResolvedValue([{ key: 'getEnergyFee', value: 420 }])

      const { hash, fee } = await accountWithMaxFee.transfer(TRANSFER)

      expect(hash).toBe(DUMMY_TRIGGER_SMART_CONTRACT_RESULT.txID)
      expect(fee).toBe(345_000n)

      expect(triggerSmartContractMock).toHaveBeenCalledWith(
        TRANSFER.token,
        'transfer(address,uint256)',
        { feeLimit: 4_655_000, callValue: 0, txLocal: true, blockHeader: DUMMY_REF_BLOCK_PARAMS },
        [
          { type: 'address', value: TronWeb.address.toHex(TRANSFER.recipient) },
          { type: 'uint256', value: TRANSFER.amount }
        ],
        TronWeb.address.toHex(ACCOUNT.address)
      )
      expect(sendRawTransactionMock).toHaveBeenCalledWith({
        ...DUMMY_TRIGGER_SMART_CONTRACT_RESULT,
        signature: [EXPECTED_SIGNATURE]
      })
    })

    test('should throw if the transfer max fee does not cover the energy at full price, even when staked energy covers it', async () => {
      triggerConstantContractMock.mockResolvedValue({
        constant_result: ['0000000000000000000000000000000000000000000000000000000000000064'],
        energy_used: 10000,
        transaction: { raw_data_hex: '0a' + '00'.repeat(200) }
      })
      getAccountResourcesMock.mockResolvedValue({
        freeNetLimit: 0,
        freeNetUsed: 0,
        NetLimit: 0,
        NetUsed: 0,
        EnergyLimit: 10000,
        EnergyUsed: 0
      })
      getChainParametersMock.mockResolvedValue([{ key: 'getEnergyFee', value: 420 }])

      const accountWithMaxFee = new WalletAccountTron(SEED_PHRASE, "0'/0/0", {
        provider: 'https://tron.web.provider/',
        transferMaxFee: 1_000_000
      })

      await expect(accountWithMaxFee.transfer({
        token: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
        recipient: 'TAibbFBAkcNioexXTFWKbp65mgLp7JiqHD',
        amount: 100_000_000
      })).rejects.toStrictEqual(new MaximumFeeExceededError('Exceeded maximum fee cost for transfer operations.'))

      expect(triggerSmartContractMock).not.toHaveBeenCalled()
    })

    test('should throw if transfer fee exceeds the transfer max fee configuration', async () => {
      triggerConstantContractMock.mockResolvedValue({
        constant_result: ['0000000000000000000000000000000000000000000000000000000000000064'],
        energy_used: 100000,
        transaction: { raw_data_hex: '0a' + '00'.repeat(200) }
      })

      getAccountResourcesMock.mockResolvedValue({
        freeNetLimit: 0,
        freeNetUsed: 0,
        NetLimit: 0,
        NetUsed: 0,
        EnergyLimit: 0,
        EnergyUsed: 0
      })

      getChainParametersMock.mockResolvedValue([
        { key: 'getEnergyFee', value: 420 }
      ])

      const accountWithMaxFee = new WalletAccountTron(SEED_PHRASE, "0'/0/0", {
        provider: 'https://tron.web.provider/',
        transferMaxFee: 0
      })

      await expect(accountWithMaxFee.transfer({
        token: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
        recipient: 'TAibbFBAkcNioexXTFWKbp65mgLp7JiqHD',
        amount: 100_000_000
      })).rejects.toStrictEqual(new MaximumFeeExceededError('Exceeded maximum fee cost for transfer operations.'))

      expect(triggerConstantContractMock).toHaveBeenCalledWith(
        'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
        'transfer(address,uint256)',
        {},
        [
          { type: 'address', value: TronWeb.address.toHex('TAibbFBAkcNioexXTFWKbp65mgLp7JiqHD') },
          { type: 'uint256', value: 100_000_000 }
        ],
        TronWeb.address.toHex(ACCOUNT.address)
      )
      expect(getAccountResourcesMock).toHaveBeenCalledWith(ACCOUNT.address)
      expect(getChainParametersMock).toHaveBeenCalledWith()
    })

    test('should throw if the node\'s latest block is more than five minutes ahead of the device clock', async () => {
      triggerConstantContractMock.mockResolvedValue({
        constant_result: ['0000000000000000000000000000000000000000000000000000000000000064'],
        energy_used: 10000,
        transaction: { raw_data_hex: '0a' + '00'.repeat(200) }
      })
      getAccountResourcesMock.mockResolvedValue({ freeNetLimit: 5000, freeNetUsed: 0, NetLimit: 0, NetUsed: 0, EnergyLimit: 0, EnergyUsed: 0 })
      getChainParametersMock.mockResolvedValue([{ key: 'getEnergyFee', value: 420 }])
      getCurrentRefBlockParamsMock.mockResolvedValue({ ...DUMMY_REF_BLOCK_PARAMS, timestamp: Date.now() + 360_000 })

      await expect(account.transfer({
        token: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
        recipient: 'TAibbFBAkcNioexXTFWKbp65mgLp7JiqHD',
        amount: 100_000_000
      }))
        .rejects.toStrictEqual(new AssertionError("The node's latest block is ahead of the device clock."))

      expect(triggerSmartContractMock).not.toHaveBeenCalled()
    })

    test('should throw if the node refuses the broadcast', async () => {
      triggerConstantContractMock.mockResolvedValue({
        constant_result: ['0000000000000000000000000000000000000000000000000000000000000064'],
        energy_used: 10000,
        transaction: { raw_data_hex: '0a' + '00'.repeat(200) }
      })
      getAccountResourcesMock.mockResolvedValue({ freeNetLimit: 5000, freeNetUsed: 0, NetLimit: 0, NetUsed: 0, EnergyLimit: 0, EnergyUsed: 0 })
      getChainParametersMock.mockResolvedValue([{ key: 'getEnergyFee', value: 420 }])
      triggerSmartContractMock.mockResolvedValue({
        transaction: { txID: '12a406f767b30e00b317758aa25fcddc0ff8a329b7cad741dd204676d0e6c5ce', raw_data_hex: '0a' + '00'.repeat(200) }
      })
      sendRawTransactionMock.mockResolvedValue({ code: 'CONTRACT_VALIDATE_ERROR', txid: '12a406f767b30e00b317758aa25fcddc0ff8a329b7cad741dd204676d0e6c5ce' })

      await expect(account.transfer({
        token: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
        recipient: 'TAibbFBAkcNioexXTFWKbp65mgLp7JiqHD',
        amount: 100_000_000
      }))
        .rejects.toStrictEqual(new ProviderError('The node refused the transaction (CONTRACT_VALIDATE_ERROR).', { reason: ProviderErrorReason.INTERNAL_SERVER_ERROR }))
    })

    test('should throw if the account is not connected to tron web', async () => {
      const disconnected = new WalletAccountTron(SEED_PHRASE, "0'/0/0")
      await expect(disconnected.transfer({
        token: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
        recipient: 'TAibbFBAkcNioexXTFWKbp65mgLp7JiqHD',
        amount: 100
      })).rejects.toStrictEqual(new ProviderRequiredError('The wallet must be connected to tron web to transfer tokens.'))
    })
  })

  describe('approve', () => {
    const APPROVE = {
      token: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
      spender: 'TAibbFBAkcNioexXTFWKbp65mgLp7JiqHD',
      amount: 100_000_000n
    }

    const DUMMY_TX_ID = '12a406f767b30e00b317758aa25fcddc0ff8a329b7cad741dd204676d0e6c5ce'

    const DUMMY_TRANSACTION = {
      txID: '12a406f767b30e00b317758aa25fcddc0ff8a329b7cad741dd204676d0e6c5ce',
      raw_data: {
        contract: [{
          type: 'TriggerSmartContract',
          parameter: {
            value: {
              contract_address: TronWeb.address.toHex(APPROVE.token),
              owner_address: TronWeb.address.toHex(ACCOUNT.address),
              data: 'deadbeef',
              call_value: 0
            }
          }
        }]
      },
      raw_data_hex: '0a' + '00'.repeat(200)
    }

    // The signature of DUMMY_TRANSACTION.txID by the test account's private key.
    const SIGNATURE = 'b4273d17c4b46fb47d59b5aca2b4134cd83e02394a28bc4e86ffda7cbe1a21762b96e3af3d273d7e874153100fb2f1510f7e6579fa5ea9dde9107d4d15e1541100'

    beforeEach(() => {
      triggerSmartContractMock.mockResolvedValue({ transaction: DUMMY_TRANSACTION })
      triggerConstantContractMock.mockResolvedValue({ energy_used: 10000 })
      sendRawTransactionMock.mockResolvedValue({ result: true, txid: DUMMY_TX_ID })
      getAccountResourcesMock.mockResolvedValue({
        freeNetLimit: 5000,
        freeNetUsed: 0,
        NetLimit: 0,
        NetUsed: 0,
        EnergyLimit: 0,
        EnergyUsed: 0
      })
      getChainParametersMock.mockResolvedValue([{ key: 'getEnergyFee', value: 420 }])
    })

    test('should successfully approve tokens to a spender', async () => {
      const { hash, fee, activationFee } = await account.approve(APPROVE)

      expect(hash).toBe(DUMMY_TX_ID)
      // 10,000 energy at 420 SUN each; bandwidth is covered by the free allowance.
      expect(fee).toBe(4_200_000n)
      expect(activationFee).toBe(0n)

      expect(triggerSmartContractMock).toHaveBeenCalledWith(
        APPROVE.token,
        'approve(address,uint256)',
        { feeLimit: 15_000_000, txLocal: true, blockHeader: DUMMY_REF_BLOCK_PARAMS },
        [
          { type: 'address', value: TronWeb.address.toHex(APPROVE.spender) },
          { type: 'uint256', value: '100000000' }
        ],
        TronWeb.address.toHex(ACCOUNT.address)
      )
      expect(sendRawTransactionMock).toHaveBeenCalledWith({
        ...DUMMY_TRANSACTION,
        signature: [SIGNATURE]
      })
    })

    test('should accept the amount as a number', async () => {
      const { hash, fee, activationFee } = await account.approve({ ...APPROVE, amount: 100_000_000 })

      expect(hash).toBe(DUMMY_TX_ID)
      expect(fee).toBe(4_200_000n)
      expect(activationFee).toBe(0n)
      expect(triggerSmartContractMock).toHaveBeenCalledWith(
        APPROVE.token,
        'approve(address,uint256)',
        { feeLimit: 15_000_000, txLocal: true, blockHeader: DUMMY_REF_BLOCK_PARAMS },
        [
          { type: 'address', value: TronWeb.address.toHex(APPROVE.spender) },
          { type: 'uint256', value: '100000000' }
        ],
        TronWeb.address.toHex(ACCOUNT.address)
      )
    })

    test('should throw if the account is not connected to tron web', async () => {
      const disconnected = new WalletAccountTron(SEED_PHRASE, "0'/0/0")
      await expect(disconnected.approve(APPROVE))
        .rejects.toStrictEqual(new ProviderRequiredError('The wallet must be connected to tron web to approve funds.'))
    })
  })

  describe('fee limit', () => {
    const CONTRACT = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t'
    const FEE_LIMIT_ERROR = new MaximumFeeExceededError('The fee limit exceeds the maximum fee cost for transaction operation.')
    const FEE_ERROR = new MaximumFeeExceededError('Exceeded maximum fee cost for transaction operation.')

    const CALL = {
      contractAddress: CONTRACT,
      functionSelector: 'approve(address,uint256)',
      parameters: [{ type: 'address', value: RECIPIENT }, { type: 'uint256', value: 100 }]
    }

    // Built by the real tron web, so that the transaction carries the fee limit it is given.
    const { transactionBuilder } = new TronWeb({ fullHost: 'https://tron.web.provider/' })

    const createAccount = (transactionMaxFee) => new WalletAccountTron(SEED_PHRASE, "0'/0/0", {
      provider: 'https://tron.web.provider/',
      transactionMaxFee
    })

    const buildCall = async (feeLimit) => {
      const { transaction } = await transactionBuilder.triggerSmartContract(
        CONTRACT,
        CALL.functionSelector,
        { feeLimit, txLocal: true, blockHeader: DUMMY_REF_BLOCK_PARAMS },
        CALL.parameters,
        TronWeb.address.toHex(ACCOUNT.address)
      )

      return transaction
    }

    beforeEach(() => {
      triggerSmartContractMock.mockReset()
      triggerSmartContractMock.mockImplementation((...args) => transactionBuilder.triggerSmartContract(...args))
      // 10,000 energy at 420 SUN each: 4,200,000 SUN.
      triggerConstantContractMock.mockResolvedValue({ energy_used: 10_000, transaction: { raw_data_hex: '00'.repeat(201) } })
      getChainParametersMock.mockResolvedValue([{ key: 'getEnergyFee', value: 420 }])
      getAccountResourcesMock.mockResolvedValue({ freeNetLimit: 5000, freeNetUsed: 0 })
      sendRawTransactionMock.mockReset()
      sendRawTransactionMock.mockResolvedValue({ result: true })
    })

    test('should work out the fee limit from transactionMaxFee', async () => {
      const { raw_data: rawData } = await createAccount(5_000_000n).signTransaction(CALL)

      expect(rawData.fee_limit).toBe(5_000_000)
    })

    test('should leave room for the bandwidth cost', async () => {
      getAccountResourcesMock.mockResolvedValue({})

      const { raw_data: rawData } = await createAccount(5_000_000n).signTransaction(CALL)

      // The simulated transaction takes 345 bytes at 1,000 SUN each.
      expect(rawData.fee_limit).toBe(4_655_000)
    })

    test('should simulate the call with its own options', async () => {
      await createAccount(5_000_000n).signTransaction({ ...CALL, options: { callValue: 7, _isConstant: true, estimateEnergy: true, confirmed: true } })

      expect(triggerConstantContractMock).toHaveBeenCalledWith(CONTRACT, CALL.functionSelector, { callValue: 7 }, CALL.parameters, TronWeb.address.toHex(ACCOUNT.address))
    })

    test('should apply to approve', async () => {
      await createAccount(5_000_000n).approve({ token: CONTRACT, spender: RECIPIENT, amount: 100 })

      expect(sendRawTransactionMock.mock.calls[0][0].raw_data.fee_limit).toBe(5_000_000)
    })

    test('should throw if staked energy lowers the fee but the call needs a fee limit above the cap', async () => {
      getAccountResourcesMock.mockResolvedValue({ freeNetLimit: 5000, EnergyLimit: 1_000_000 })

      await expect(createAccount(1_000_000n).sendTransaction(CALL)).rejects.toStrictEqual(FEE_ERROR)
      expect(sendRawTransactionMock).not.toHaveBeenCalled()
    })

    test('should keep a fee limit within the cap', async () => {
      const { raw_data: rawData } = await createAccount(5_000_000n).signTransaction({ ...CALL, options: { feeLimit: 5_000_000 } })

      expect(rawData.fee_limit).toBe(5_000_000)
    })

    test('should throw if the caller sets a fee limit above the cap', async () => {
      const cappedAccount = createAccount(5_000_000n)
      const call = { ...CALL, options: { feeLimit: 5_000_001 } }

      await expect(cappedAccount.signTransaction(call)).rejects.toStrictEqual(FEE_LIMIT_ERROR)
      await expect(cappedAccount.sendTransaction(call)).rejects.toStrictEqual(FEE_LIMIT_ERROR)
      expect(sendRawTransactionMock).not.toHaveBeenCalled()
    })

    test('should throw if a prebuilt or signed transaction has a fee limit above the cap', async () => {
      const cappedAccount = createAccount(5_000_000n)
      const prebuilt = await buildCall(5_000_001)
      const signed = await account.signTransaction(prebuilt)

      await expect(cappedAccount.signTransaction(prebuilt)).rejects.toStrictEqual(FEE_LIMIT_ERROR)
      await expect(cappedAccount.sendTransaction(prebuilt)).rejects.toStrictEqual(FEE_LIMIT_ERROR)
      await expect(cappedAccount.sendTransaction(signed)).rejects.toStrictEqual(FEE_LIMIT_ERROR)
      expect(sendRawTransactionMock).not.toHaveBeenCalled()
    })

    test('should send a transaction it signed under the same cap', async () => {
      const cappedAccount = createAccount(5_000_000n)
      const signed = await cappedAccount.signTransaction(CALL)

      const { hash, fee } = await cappedAccount.sendTransaction(signed)

      expect(hash).toBe(signed.txID)
      expect(fee).toBe(4_200_000n)
    })

    test('should check the cap before signing', async () => {
      const signTransaction = jest.spyOn(SeedSignerTron.prototype, 'signTransaction')

      try {
        await expect(createAccount(5_000_000n).sendTransaction({ ...CALL, options: { feeLimit: 5_000_001 } })).rejects.toStrictEqual(FEE_LIMIT_ERROR)
        // The fee limit fits the cap, but the energy the call uses does not.
        await expect(createAccount(1_000_000n).sendTransaction(await buildCall(1_000_000))).rejects.toStrictEqual(FEE_ERROR)

        expect(signTransaction).not.toHaveBeenCalled()
      } finally {
        signTransaction.mockRestore()
      }
    })

    test('should not sign a fee limit above the highest one the network accepts', async () => {
      getChainParametersMock.mockResolvedValue([{ key: 'getEnergyFee', value: 420 }, { key: 'getMaxFeeLimit', value: 15_000_000_000 }])

      const cappedAccount = new WalletAccountTron(SEED_PHRASE, "0'/0/0", {
        provider: 'https://tron.web.provider/',
        transactionMaxFee: 20_000_000_000n,
        transferMaxFee: 20_000_000_000n
      })

      const { raw_data: rawData } = await cappedAccount.signTransaction(CALL)
      await cappedAccount.transfer({ token: CONTRACT, recipient: RECIPIENT, amount: 100 })

      expect(rawData.fee_limit).toBe(15_000_000_000)
      expect(sendRawTransactionMock.mock.calls[0][0].raw_data.fee_limit).toBe(15_000_000_000)
    })

    test('should keep the default fee limit without a cap', async () => {
      const { raw_data: rawData } = await account.signTransaction(CALL)

      expect(rawData.fee_limit).toBe(15_000_000)
      expect(triggerConstantContractMock).not.toHaveBeenCalled()
    })
  })

  describe('toReadOnlyAccount', () => {
    test('should return a read-only copy of the account', async () => {
      const readOnlyAccount = await account.toReadOnlyAccount()

      const readOnlyAddress = await readOnlyAccount.getAddress()
      expect(readOnlyAddress).toBe(ACCOUNT.address)
    })
  })
})
