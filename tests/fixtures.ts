import { RawGraph } from '../src/types';

/**
 * A minimal hand-built graph that exercises every branch of the filter
 * logic:
 *
 *   public-fe ──► api ──► svc ──► db(rds)
 *                         │
 *                         └──► vuln-svc ──► queue(sqs)
 *
 *   internal-cron ──► svc
 *
 * - `public-fe` is publicExposed
 * - `vuln-svc` has a vulnerability
 * - `db` is an RDS sink; `queue` is an SQS sink
 * - `internal-cron` is non-public and reaches no sink
 */
export const fixtureGraph: RawGraph = {
  nodes: [
    { name: 'public-fe', kind: 'service', publicExposed: true },
    { name: 'api', kind: 'service', publicExposed: false },
    { name: 'svc', kind: 'service', publicExposed: false },
    {
      name: 'vuln-svc',
      kind: 'service',
      publicExposed: false,
      vulnerabilities: [
        {
          file: 'src/x.java',
          severity: 'high',
          message: 'test vuln',
        },
      ],
    },
    { name: 'internal-cron', kind: 'service', publicExposed: false },
    { name: 'db', kind: 'rds' },
    { name: 'queue', kind: 'sqs' },
  ],
  edges: [
    { from: 'public-fe', to: ['api'] },
    { from: 'api', to: ['svc'] },
    { from: 'svc', to: ['db', 'vuln-svc'] },
    { from: 'vuln-svc', to: ['queue'] },
    { from: 'internal-cron', to: ['svc'] },
  ],
};
