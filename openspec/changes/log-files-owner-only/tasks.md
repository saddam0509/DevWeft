## 1. Log file mode

- [x] 1.1 Test: controller and worker log files are created `0600` under umask `0002` (fails before the fix)
- [x] 1.2 Create log files with `mode: 0o600` in the logger's file system seam
