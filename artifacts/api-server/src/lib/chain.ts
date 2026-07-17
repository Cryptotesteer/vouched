import {
  createPublicClient,
  createWalletClient,
  http,
  defineChain,
  type Address,
  type Hash,
  keccak256,
  toBytes,
  getAddress,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";

// Monad Mainnet chain definition
export const monadMainnet = defineChain({
  id: 143,
  name: "Monad",
  nativeCurrency: { name: "MON", symbol: "MON", decimals: 18 },
  rpcUrls: {
    default: { http: ["https://rpc.monad.xyz"] },
  },
  blockExplorers: {
    default: {
      name: "MonadScan",
      url: "https://monadexplorer.com",
    },
  },
});

// VouchedCredential ABI — only what the backend needs
export const VOUCHED_ABI = [
  {
    name: "issueCredential",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "contributor", type: "address" },
      { name: "project", type: "string" },
      { name: "description", type: "string" },
      { name: "evidenceHash", type: "bytes32" },
    ],
    outputs: [{ name: "credentialId", type: "uint256" }],
  },
  {
    name: "getCredential",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "credentialId", type: "uint256" }],
    outputs: [
      {
        name: "",
        type: "tuple",
        components: [
          { name: "id", type: "uint256" },
          { name: "contributor", type: "address" },
          { name: "project", type: "string" },
          { name: "description", type: "string" },
          { name: "evidenceHash", type: "bytes32" },
          { name: "issuedAt", type: "uint256" },
        ],
      },
    ],
  },
  {
    name: "totalCredentials",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    name: "CredentialIssued",
    type: "event",
    inputs: [
      { name: "credentialId", type: "uint256", indexed: true },
      { name: "contributor", type: "address", indexed: true },
      { name: "project", type: "string", indexed: false },
      { name: "description", type: "string", indexed: false },
      { name: "evidenceHash", type: "bytes32", indexed: true },
      { name: "issuedAt", type: "uint256", indexed: false },
    ],
  },
] as const;

function getContractAddress(): Address {
  const addr = process.env["CONTRACT_ADDRESS"];
  if (!addr) throw new Error("CONTRACT_ADDRESS env var is not set");
  return addr as Address;
}

function getWalletAccount() {
  const pk = process.env["BACKEND_WALLET_PRIVATE_KEY"];
  if (!pk) throw new Error("BACKEND_WALLET_PRIVATE_KEY env var is not set");
  const key = pk.startsWith("0x") ? (pk as `0x${string}`) : (`0x${pk}` as `0x${string}`);
  return privateKeyToAccount(key);
}

export const publicClient = createPublicClient({
  chain: monadMainnet,
  transport: http(),
});

/**
 * Issue a credential onchain using the backend wallet.
 * Monad charges gas on the limit — we estimate + add 10% buffer.
 */
export async function issueCredentialOnchain(params: {
  contributorAddress: Address;
  project: string;
  description: string;
  evidenceUrl: string;
}): Promise<{ txHash: Hash; credentialId: bigint }> {
  const account = getWalletAccount();
  const contractAddress = getContractAddress();

  const walletClient = createWalletClient({
    account,
    chain: monadMainnet,
    transport: http(),
  });

  // Hash the evidence URL to get a bytes32
  const evidenceHash = keccak256(toBytes(params.evidenceUrl)) as `0x${string}`;

  // Estimate gas then add 10% buffer (Monad charges on gas_limit)
  const gasEstimate = await publicClient.estimateContractGas({
    address: contractAddress,
    abi: VOUCHED_ABI,
    functionName: "issueCredential",
    args: [params.contributorAddress, params.project, params.description, evidenceHash as `0x${string}`],
    account: account.address,
  });
  const gasLimit = gasEstimate + gasEstimate / 10n;

  const txHash = await walletClient.writeContract({
    address: contractAddress,
    abi: VOUCHED_ABI,
    functionName: "issueCredential",
    args: [params.contributorAddress, params.project, params.description, evidenceHash as `0x${string}`],
    gas: gasLimit,
  });

  // Wait for the transaction receipt
  const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });

  // Parse the CredentialIssued event to extract the credentialId
  // Event topic 1 = credentialId (indexed uint256)
  const log = receipt.logs[0];
  const credentialId = log ? BigInt(log.topics[1] ?? "0x0") : 0n;

  return { txHash, credentialId };
}

/**
 * Compute the keccak256 hash of a string (e.g. evidence URL).
 */
export function hashEvidence(evidenceUrl: string): string {
  return keccak256(toBytes(evidenceUrl));
}

/**
 * Derive a stable Ethereum address from a Supabase UUID.
 * Mirrors the logic in routes/users.ts so the issue route can fall back
 * to a computed address when wallet_address is missing from the DB row.
 */
export function deriveWalletAddress(userId: string): string {
  const hash = keccak256(toBytes(userId));
  return getAddress(`0x${hash.slice(-40)}`);
}

/**
 * Read a credential from the chain.
 */
export async function getOnchainCredential(credentialId: bigint) {
  const contractAddress = getContractAddress();
  const cred = await publicClient.readContract({
    address: contractAddress,
    abi: VOUCHED_ABI,
    functionName: "getCredential",
    args: [credentialId],
  });
  return cred;
}
