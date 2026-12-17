# Arc Pay

Create USDC payment links and get paid on Arc Testnet. Payers open a link, connect a wallet, and pay. USDC goes straight to the merchant's wallet, and the app confirms the payment onchain.

Built with [Arc Studio](https://studio.arc.io)

## Tech stack

- React 18, Vite, TypeScript, Tailwind CSS
- wagmi, viem, ConnectKit
- Bun API server (`server/`) that stores payment links and verifies payments against the chain
- Arc Testnet, USDC

## Development

Prerequisites: [Bun](https://bun.sh).

```bash
bun install
bun run server   # API on port 3001
bun run dev      # app on port 5173, proxies /api to the server
```

Other commands: `bun run check` (lint and typecheck).

### Environment variables

All optional.

- `PORT`: API server port (default 3001).
- `DATA_FILE`: where payment links are saved (default `data/invoices.json`).
- `RPC_URL_Arc_Testnet`: your own Arc Testnet RPC URL for payment verification. Falls back to the public RPC.
- `RPC_PROXY_BASE_URL`, `RPC_PROXY_TOKEN`, `RPC_PROXY_CHAINS`: provisioned by Arc Studio. Optional outside Arc Studio.
