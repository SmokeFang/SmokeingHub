# msg

Direct anonymous end-to-end encrypted messaging portal at **https://5ivesaw.github.io/msg**.

## Highlights
- **Zero-account guest messaging**: Open the link from any browser (including public/cafe PCs), optionally set any display name and avatar, and chat immediately.
- **Instant Discord notifications**: Delivers new visitor messages along with IP, location, ISP, device info, and a direct reply link to the Admin inbox.
- **Two-way real-time E2EE**: Messages are end-to-end encrypted (secp256k1 ECDH + AES-256-GCM) and streamed live over redundant port-443 WSS relays with live typing, online presence, read receipts, reactions, markdown, and image attachments.
- **Built-in Admin inbox**: Unlock with your Admin passphrase (`Ctrl+Shift+A` or `#admin`) to view all visitor threads, inspect connection metadata, pin/rename chats, and reply live.

## Rotate Passphrase or Webhook
```bash
node tools/rotate-admin.mjs --passphrase "your-new-passphrase"
```
Paste the printed `adminPubkey` / `adminVault` (or `hook`) into `js/config.js`.
