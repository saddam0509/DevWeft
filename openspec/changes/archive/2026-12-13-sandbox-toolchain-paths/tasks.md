## 1. Toolchain folders inside the sandbox

- [x] 1.1 Real-bubblewrap test: a configured toolchain folder is readable and not writable inside L1
- [x] 1.2 Validation tests: home, ancestors, relative, missing, file and symlink-to-home entries are refused
- [x] 1.3 Doctor test: a home-installed node yields its tool-root suggestion and the config command
- [x] 1.4 Implement the setting, the binding, the serve wiring and the doctor block; document it in FIRST-10-MINUTES
- [x] 1.5 Real OpenCode run with `sandboxToolchainPaths` set: the agent runs `npm test` with the nvm `node`
