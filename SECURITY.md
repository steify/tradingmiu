# Security

Please **do not open a public issue** for security problems.

Report them privately through GitHub: **Security › Report a vulnerability** on this repository
(private vulnerability reporting). Include the version, the platform (Windows, Android, web) and the steps to reproduce.
We reply as soon as possible and credit the reporter in the changelog, if desired.

What we care about most:
- exchange API keys (stored only on the device, encrypted; the app never asks for withdrawal permission);
- account sessions and the cloud alerts server;
- code injection through shared content (community posts, scripts, chat) or Pine scripts.

Scope: this repository (desktop, Android and web app). The server is in the `tradingmiu-api` repository and the
Pine compiler in `pineapple`.
