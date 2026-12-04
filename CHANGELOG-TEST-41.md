# RF ONLINE NEXT v18 TEST 41

- Routine DKP financial writes now append to the bounded history tail without reconstructing archived JSON payloads.
- Validate the owner index and latest archive metadata before rollover; archive/index/balance writes remain atomic.
- Legacy archive metadata lookup is narrowed to the target UUID.
- Financial operation receipts use exact OperationID lookup and read only the matching row.
- Global ScriptLock remains in place; no claim of parallel GAS writes.
- 88/88 local Node.js test files passed using VM/mocks. No live Apps Script quota/latency, production migration or browser acceptance performed.
