# Legacy tender cleanup backup manifest

The production admin records were inspected before cleanup. Financial, payment, download, and audit records remain in the production store and are not deleted by the legacy purge path.

| Society | Tender ID | State before cleanup | Payment/history condition |
|---|---|---|---|
| Sample Tender - Asmita Sameer CHSL (Demonstration) | `9e76e94b-65e0-40ee-b218-0f65994edb68` | Archived, already soft-deleted | Payment request records present |
| NEELAM | `9bccb54a-6580-4793-9b3e-dc0bc66eaa50` | Archived, already soft-deleted | Paid payment and download history present |
| REHAN | `8d83f0f7-4796-48cb-b656-a4cac8ebba54` | Published, collection expired | Paid payment and download history present |
| FAISAL | `9a880360-2ad3-4800-aab8-304e5b2afaed` | Published, collection/submission expired | Paid payment record present |

Cleanup scope is limited to the four IDs above. The purge operation removes only the tender record and private tender files, while preserving payment records, UTR data, contractor download history, and audit logs.
