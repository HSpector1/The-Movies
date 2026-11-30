# M1a engine postflight — 2026-11-27

The coordinator checked the completed lane log, wrapper exit and lock release. The preflight sampled AC power, 1,797,205,336 KiB available and zero competing heavy processes. Its six file pins still match. All 24,661 bound engine paths matched after execution. The three checkout HEAD, status and index snapshots and available HANDOFF hashes matched while the lock was held. The wrapper exited 0 and released its owned lock.

This covers the selected engine commands and one Chrome journey. The handoff configuration is in place. No Claude snapshot attempt was observed under the lane, so deferral behavior remains open. Native evidence is pending the Owner's toolchain setup. The prior Sprint 27 integrity failure remains in its original record.

Local evidence file `~/Studio-M1a/evidence/engine-r2/lane.log` has SHA-256 `d25feca1de82ac599300485837936a0fa4221ba945af7302656aefafc814d2ca`.

## Independent native postflight, November 30

A separate read-only reviewer verified the four lane admissions, AC power, six preflight file pins per lane, bound source paths and NUnit results. r1, r3 and r4 have matching before/after freeze snapshots. r2 stopped at its source check after PlayMode changed antiAliasing. Its exit 1 and captured diff remain part of the result. The next lane bound the pinned bytes. The reviewer checked the canonical admission, the successful build, engine output, the player's applied snapshot, orderly exit, process cleanup and lock release. All 1,608 Unity paths matched after shutdown. Engine and Unity HEADs matched their explicit remote refs.

During the overnight launch's idle period on November 30, the coordinator briefly invoked clang to identify the Quartz window for the screenshot. This overlapped the idle player after all measured test/build stages. The evidence establishes launch, rendering and Bridge communication. Whole-session exclusivity, sustained frame-rate qualification, player acceptance and CF09 native attestation remain open.
