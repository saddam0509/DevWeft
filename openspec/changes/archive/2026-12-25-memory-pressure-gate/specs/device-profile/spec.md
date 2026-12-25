## ADDED Requirements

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
