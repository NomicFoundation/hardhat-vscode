---
"hardhat-solidity": patch
"@nomicfoundation/solidity-language-server": patch
"@nomicfoundation/coc-solidity": patch
---

Treat the `libs` folders from `foundry.toml` as part of a Foundry project, so files in a dependency folder other than `lib` (e.g. Soldeer's `dependencies`) get the project's remappings.
