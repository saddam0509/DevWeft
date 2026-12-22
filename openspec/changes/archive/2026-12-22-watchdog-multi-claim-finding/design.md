## Decisions

- Report only: only the holder can release a claim (WORKER-PROCEDURE Recovery 5); the architect asks the worker to release.
- Exempt the lease holder and REVIEW tasks: the architect may hold several REVIEW claims.
- De-duplication key `multi-claim:<session>:<sorted ids>`: a changed task set is a new notice; an unchanged one is not repeated.
