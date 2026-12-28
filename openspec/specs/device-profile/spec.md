# device-profile Specification

## Purpose
Defines read-only device detection with sourced, confidence-rated readings, plus the concurrency and sandbox-level recommendations and the ask-before-installing rule derived from them (DW-016, ADR-023).

## Requirements

### Requirement: Device profile detects the documented fields

The system SHALL report OS, architecture, CPU cores, total and free RAM, each GPU's vendor, model and VRAM where readable, free disk on the data root, and installed tools with version and path where available. (DW-016, DW-002, ADR-023)

#### Scenario: Complete fixture profile is reported field by field

- **WHEN** detection runs against a fixed fixture reporting linux/x64, 8 cores, 16384 MB total and 12288 MB free RAM, one GPU with 16384 MB VRAM, 51200 MB free on the data root, and git, gh and node present
- **THEN** the profile carries each of those values in the corresponding contract field, with node recorded with its version and path

### Requirement: Every reading carries a source and a confidence

Each profile value SHALL carry a reading naming its source and a confidence of measured, reported or unknown, so no value is presented as more certain than its source warrants. (DW-016, ADR-023)

#### Scenario: RAM reading names its source

- **WHEN** the fixture profile reports 12288 MB free RAM from the OS memory source
- **THEN** a reading for RAM names that source with confidence measured

#### Scenario: Tool version is reported, not measured

- **WHEN** the fixture reports node version from the tool's own version output
- **THEN** the tools reading for node has confidence reported and the version value is carried through unchanged

### Requirement: Unreadable values are unknown, never zero or guessed

A value that cannot be read SHALL be reported as unknown with an unknown-confidence reading, and SHALL NOT be reported as zero or populated with a guessed value. (DW-016, ADR-023)

#### Scenario: GPU present but VRAM unreadable

- **WHEN** the fixture reports a GPU model but the VRAM query fails or is unavailable
- **THEN** the GPU entry omits vramMb rather than reporting 0, and the VRAM reading has confidence unknown

#### Scenario: No GPU can be detected at all

- **WHEN** the fixture detected no GPU through any source
- **THEN** the gpus list is empty and a GPU reading records confidence unknown with the sources tried

### Requirement: Detection is read-only with no network call and no install

Detection SHALL be read-only: it SHALL run no installer, download nothing and make no network call. (DW-016, ADR-035)

#### Scenario: Detection on a fixture with a missing tool installs nothing

- **WHEN** detection runs and the fixture shows a required tool absent
- **THEN** the tool is reported absent, no installation is started, and no network call is made during detection

### Requirement: A missing tool is reported absent and offered only later

A tool that is not found SHALL be reported as absent with its name recorded, never as present with an invented version, and any remedy is a separate consent-gated offer. (DW-016, DW-002)

#### Scenario: Container runtime missing from the fixture

- **WHEN** the fixture tool list contains git and node but no docker or podman binary
- **THEN** the profile records container runtimes as absent, and detection ends without offering or starting any install

### Requirement: Free disk on the data root is measured and low disk is flagged

The profile SHALL measure free disk on the data root resolved by the platform capability (ADR-032), and a nearly full disk SHALL be flagged in the doctor output. (DW-016, ADR-032)

#### Scenario: Data root nearly full

- **WHEN** the fixture reports 512 MB free on the data root
- **THEN** the disk reading is measured at 512 MB and the doctor output flags the data root as nearly full

#### Scenario: Data root has ample space

- **WHEN** the fixture reports 51200 MB free on the data root
- **THEN** the disk reading is measured and no nearly-full flag is raised

### Requirement: Concurrency recommendation never exceeds the configured caps

The recommended worker count SHALL NOT exceed the configured maximum, SHALL be lowered when free RAM is low, and SHALL carry reasons naming each constraint applied. The RAM bound SHALL be `running + floor((free − reserve) / workerMemoryMb)`, minimum 1, with a 2048 MB reserve. (DW-016, DW-021, ADR-023, ADR-031)

#### Scenario: Ample RAM recommends the capped maximum

- **WHEN** caps allow at most 4 workers and the fixture reports 16384 MB free RAM
- **THEN** the recommendation is 4 workers with a reason naming the cap as the binding constraint

#### Scenario: Low RAM lowers the worker count below the cap

- **WHEN** caps allow at most 4 workers, nothing runs and the fixture reports 4096 MB free RAM
- **THEN** the recommendation is 2 workers with a reason naming free RAM as the binding constraint

#### Scenario: Running workers are not counted twice

- **WHEN** caps allow at most 2 workers, 1 attempt runs and the fixture reports 6100 MB free RAM
- **THEN** the recommendation is 2 workers, so a second attempt may start

#### Scenario: A configured budget changes the RAM bound

- **WHEN** caps allow at most 4 workers, nothing runs, `workerMemoryMb` is 2048 and the fixture reports 6144 MB free RAM
- **THEN** the recommendation is 2 workers and the reason names 2048 MB per worker

#### Scenario: Cap of one is never exceeded

- **WHEN** caps allow at most 1 worker and the fixture reports 32768 MB free RAM
- **THEN** the recommendation is 1 worker, never more

### Requirement: Recommended sandbox level reflects what is actually available

The recommended sandbox level SHALL be L1 only when the worker-sandbox capability reports L1 available, SHALL otherwise recommend L0 under its own label, and SHALL name the unavailable level in its reasons. (DW-016, DW-021, ADR-022)

#### Scenario: L1 available is recommended

- **WHEN** the fixture sandbox levels include L1 and caps allow L1
- **THEN** the recommended level is L1 with a reason naming L1 as available

#### Scenario: Unavailable L1 is reflected in the recommendation

- **WHEN** the fixture sandbox levels contain only L0 because L1 cannot start on this platform
- **THEN** the recommended level is L0, the reasons state that L1 is unavailable and why, and the recommendation is never labelled L1

### Requirement: Every install is offered with size, source and licence, and runs only on agreement

Any install or download — database, container runtime, emulator, browser engine, model runtime or model — SHALL be offered showing its size, source and licence, and SHALL run only after the user agrees. (DW-016, DW-018)

#### Scenario: Declining an offered install changes nothing

- **WHEN** a container runtime install is offered with size, source and licence and the user declines
- **THEN** nothing is installed or downloaded, the tool remains recorded absent, and no other profile field changes

#### Scenario: Agreeing to an offered install installs only that item

- **WHEN** the user agrees to the offered container runtime install
- **THEN** only that runtime is installed, and the profile is refreshed on re-detection before it is relied on

#### Scenario: Unknown size, source or licence is stated, not hidden

- **WHEN** an offered item's licence cannot be determined from catalogue data
- **THEN** the offer states that the licence is unknown instead of omitting it

### Requirement: The recommendation is overridable only within the hard caps

The user SHALL be able to override the recommended worker count and sandbox level, but the effective values SHALL never exceed the configured hard caps. (DW-016, ADR-022)

#### Scenario: User override above the cap is clamped to the cap

- **WHEN** the user overrides the worker count to 8 while caps allow at most 4
- **THEN** the effective worker count is 4 and the override is reported as clamped by the cap

#### Scenario: User override within the caps takes effect

- **WHEN** the recommendation is 2 workers under a cap of 4 and the user sets 3
- **THEN** the effective worker count is 3 with no cap reason

### Requirement: Scheduler adapts live worker concurrency to the device
On every scheduler tick the controller SHALL recompute the worker recommendation from live free RAM, CPU count and load average, within `maxWorkers`, and SHALL lease new tasks only while running attempts are below it. Shrinking SHALL never stop a running worker. Each change SHALL be recorded with its reasons. (DW-016; DW-021; ADR-023)

#### Scenario: Free memory allows more workers
- **WHEN** the recommendation rises from 1 to 3 and five tasks are ready
- **THEN** the next tick leases up to two more tasks, so three attempts run

#### Scenario: Memory pressure stops new leases without killing workers
- **WHEN** three attempts run and free RAM drops so the recommendation is 1
- **THEN** no new task is leased, the three running workers continue, and a concurrency-change event names free RAM

#### Scenario: High CPU load holds the count
- **WHEN** the one-minute load average per CPU is at or above 0.9
- **THEN** the recommendation does not exceed the number of running attempts, with a reason naming CPU load

### Requirement: Load cap uses hysteresis and never starves dispatch
The load-based concurrency cap SHALL engage only after load per CPU stays at or above the high threshold (default 0.9) for a sustained window (default 30 s), and release only after it stays below the low threshold (default 0.75) for the same window; thresholds, window and clock SHALL be injectable. While engaged the effective cap SHALL allow at least 1 running attempt, and `concurrency-changed` SHALL record only actual changes, once per change. (DW-016; DW-021; ADR-023)

#### Scenario: Oscillating load inside the window produces no cap change
- **WHEN** load per CPU oscillates around the high threshold without staying at or above it for the full window
- **THEN** the load cap neither engages nor releases, the effective worker count is unchanged, and no `concurrency-changed` event is recorded

#### Scenario: Sustained high load lowers the cap once
- **WHEN** load per CPU stays at or above the high threshold for the full window
- **THEN** the load cap engages exactly once, the effective cap falls to the running count, and a single `concurrency-changed` event records the change

#### Scenario: The cap never falls below one running attempt
- **WHEN** the load cap is engaged and no attempts are running
- **THEN** the effective cap is 1, so one attempt still leases and work progresses on a busy machine

#### Scenario: Sustained low load raises the cap once
- **WHEN** the load cap is engaged and load per CPU then stays below the low threshold for the full window
- **THEN** the load cap releases exactly once, the effective cap returns to the other bounds, and a single `concurrency-changed` event records the change

### Requirement: Memory pressure and swap are read per platform
The device module SHALL read swap use and a memory-pressure signal with built-in OS interfaces only (Linux `/proc/meminfo` and `/proc/pressure/memory`; macOS `sysctl`; Windows one CIM query polled at most every 30 s) and classify pressure as `normal`, `elevated`, `high` or `unknown`. An unreadable value SHALL be `unknown`, never zero. (DW-002; DW-016)

#### Scenario: Linux stall time classifies pressure
- **WHEN** `/proc/pressure/memory` reports `some avg10` of 12
- **THEN** pressure is `high`

#### Scenario: macOS pressure level maps to the classification
- **WHEN** `kern.memorystatus_vm_pressure_level` is 2
- **THEN** pressure is `elevated`

#### Scenario: Windows commit ratio classifies pressure
- **WHEN** committed memory is 92 % of the commit limit
- **THEN** pressure is `high`

#### Scenario: An unreadable platform reports unknown
- **WHEN** the pressure source cannot be read
- **THEN** pressure is `unknown` and the scheduler applies only the existing RAM, CPU and load bounds

### Requirement: macOS free memory counts reclaimable pages
On macOS the device profile SHALL report free memory from `vm_stat` as free + inactive + speculative pages instead of `os.freemem()`. (DW-002)

#### Scenario: A Mac with cached memory is not reported as full
- **WHEN** `vm_stat` reports 1 000 free, 300 000 inactive and 20 000 speculative pages of 16 384 bytes
- **THEN** free memory is reported as 5 015 MB

### Requirement: Memory pressure holds new launches without stopping work
The scheduler SHALL hold new worker launches at the running count (minimum 1) while the memory-pressure cap is engaged. The cap SHALL engage after pressure stays `high` for a sustained window (default 30 s) and release after it stays `normal` for that window; `elevated` and `unknown` hold the state. Running workers SHALL never be stopped for memory and free swap SHALL never add capacity. (DW-016; DW-021; ADR-023)

#### Scenario: Sustained high pressure caps launches once
- **WHEN** pressure stays `high` for the full window while two workers run
- **THEN** the recommendation is capped at 2 with a reason naming memory pressure, and no running worker is stopped

#### Scenario: Brief pressure spikes change nothing
- **WHEN** pressure is `high` for less than the window and then `elevated`
- **THEN** the memory-pressure cap does not engage

#### Scenario: Pressure never starves dispatch
- **WHEN** the cap is engaged and no workers run
- **THEN** the recommendation is 1

### Requirement: Swap and pressure are visible to the user
The device API, the TUI machine panel and the web device page SHALL show swap used and total, and the pressure level with its source. While the cap is engaged they SHALL say that new workers wait for memory. Unknown readings SHALL be shown as not available on this system. (DW-021)

#### Scenario: Engaged cap is explained
- **WHEN** the memory-pressure cap is engaged
- **THEN** the device page and TUI panel show the pressure level and that new workers wait for memory

### Requirement: Per-worker memory budget is user configuration

`workerMemoryMb` SHALL default to 1024 MB, SHALL have a minimum of 256 and SHALL be user-only, because a lower value raises parallelism. (DW-021, ADR-031)

#### Scenario: A repository file cannot lower the per-worker budget

- **WHEN** a repository configuration file sets `workerMemoryMb`
- **THEN** the value is refused as user-only and the user value stays in effect
