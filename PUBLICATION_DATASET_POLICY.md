# Public release dataset policy

The supplied India AI Open dataset is intentionally excluded from this repository because its public redistribution permission has not been established.

At build time, run:

```text
npm run dataset:setup
```

The command downloads the organizer-provided archive, verifies its pinned SHA-256, rejects unsafe archive paths, and validates 120 restaurants, 3,000 dishes, 40 intents, unique IDs and restaurant references before installation. The archive URL and checksum are defined in `scripts/setup-dataset.mjs`.
