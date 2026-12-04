# RF ONLINE NEXT v18 TEST 39

- Fixed archive row pointer collisions when several DKP accounts roll over in the same atomic batch (raid awards, guild penalties, auction outbid/winner correction).
- Added regression test `tests/v18-dkp-multi-owner-rollover.cjs`.
- Frontend/backend version `18.0-test39`; GAS import package synchronized.
- No production configuration, data, credentials, migrations, deployment or trigger changes. Test environment only.
