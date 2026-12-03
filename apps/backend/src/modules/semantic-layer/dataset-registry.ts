import { Injectable } from '@nestjs/common';
import type { DatasetId, DatasetSummary, SuggestedQuestion } from '@cda/shared';
import type {
  DatasetDefinition,
  DimensionDefinition,
  MetricDefinition,
  TableJoinDefinition,
} from './types/semantic.types';
import {
  CUSTOMER_BRANCH_METRICS,
  ONBOARDING_METRICS,
  TRANSACTION_METRICS,
} from './metrics/banking-metrics';
import {
  CUSTOMER_BRANCH_DIMENSIONS,
  ONBOARDING_DIMENSIONS,
  TRANSACTION_DIMENSIONS,
} from './dimensions/banking-dimensions';

const DATASETS: Record<DatasetId, DatasetDefinition> = {
  onboarding: {
    id: 'onboarding',
    name: 'Onboarding Analytics',
    description:
      'Customer onboarding applications, approval/rejection rates, compliance reasons, and branch processing times across customer segments.',
    baseTable: 'onboarding_applications',
    baseAlias: 'oa',
    dateField: 'application_date',
    allowedTables: ['onboarding_applications', 'customers', 'branches'],
    joins: {
      customers: {
        table: 'customers',
        alias: 'c',
        joinSql: 'INNER JOIN customers c ON oa.customer_id = c.id',
      },
      branches: {
        table: 'branches',
        alias: 'b',
        joinSql: 'INNER JOIN branches b ON oa.branch_id = b.id',
      },
    },
    metrics: ONBOARDING_METRICS,
    dimensions: ONBOARDING_DIMENSIONS,
  },
  transactions: {
    id: 'transactions',
    name: 'Transaction Analytics',
    description:
      'Banking transaction values, volumes, averages, failure rates, and trends across customers, segments, branches, and transaction types.',
    baseTable: 'transactions',
    baseAlias: 't',
    dateField: 'transaction_date',
    allowedTables: ['transactions', 'customers', 'branches'],
    joins: {
      customers: {
        table: 'customers',
        alias: 'c',
        joinSql: 'INNER JOIN customers c ON t.customer_id = c.id',
      },
      branches: {
        table: 'branches',
        alias: 'b',
        joinSql: 'INNER JOIN branches b ON t.branch_id = b.id',
      },
    },
    metrics: TRANSACTION_METRICS,
    dimensions: TRANSACTION_DIMENSIONS,
  },
  customers_branches: {
    id: 'customers_branches',
    name: 'Customer & Segment Directory',
    description:
      'Registered banking customer distribution across Retail, SME, Corporate, and Enterprise segments and cities.',
    baseTable: 'customers',
    baseAlias: 'c',
    dateField: 'registration_date',
    allowedTables: ['customers'],
    joins: {},
    metrics: CUSTOMER_BRANCH_METRICS,
    dimensions: CUSTOMER_BRANCH_DIMENSIONS,
  },
};

export const SUGGESTED_QUESTIONS: SuggestedQuestion[] = [
  {
    id: 'q1',
    question: 'Show monthly onboarding applications by customer segment.',
    category: 'Onboarding',
    dataset: 'onboarding',
  },
  {
    id: 'q2',
    question: 'Which branches have the highest rejection rate?',
    category: 'Branches',
    dataset: 'onboarding',
  },
  {
    id: 'q3',
    question: 'Compare retail and SME onboarding volumes.',
    category: 'Onboarding',
    dataset: 'onboarding',
  },
  {
    id: 'q4',
    question: 'Show the top five customers by transaction value.',
    category: 'Customers',
    dataset: 'transactions',
  },
  {
    id: 'q5',
    question: 'What is the total transaction value this month?',
    category: 'Transactions',
    dataset: 'transactions',
  },
  {
    id: 'q6',
    question: 'Show monthly transaction trends for the last six months.',
    category: 'Transactions',
    dataset: 'transactions',
  },
  {
    id: 'q7',
    question: 'Which customer segment has the highest approval rate?',
    category: 'Onboarding',
    dataset: 'onboarding',
  },
  {
    id: 'q8',
    question: 'Compare application rejection rates across branches.',
    category: 'Branches',
    dataset: 'onboarding',
  },
  {
    id: 'q9',
    question: 'Show the average onboarding processing time by branch.',
    category: 'Branches',
    dataset: 'onboarding',
  },
  {
    id: 'q10',
    question: 'Which branches have the highest transaction volumes?',
    category: 'Branches',
    dataset: 'transactions',
  },
];

@Injectable()
export class DatasetRegistryService {
  getDataset(id: string): DatasetDefinition | undefined {
    return DATASETS[id as DatasetId];
  }

  getAllDatasets(): DatasetDefinition[] {
    return Object.values(DATASETS);
  }

  getMetric(datasetId: DatasetId, metricName: string): MetricDefinition | undefined {
    return DATASETS[datasetId]?.metrics[metricName];
  }

  getDimension(datasetId: DatasetId, dimensionName: string): DimensionDefinition | undefined {
    return DATASETS[datasetId]?.dimensions[dimensionName];
  }

  resolveRequiredJoins(datasetId: DatasetId, requiredTables: Set<string>): TableJoinDefinition[] {
    const dataset = DATASETS[datasetId];
    if (!dataset) return [];

    const joins: TableJoinDefinition[] = [];
    for (const tableName of requiredTables) {
      if (tableName === dataset.baseTable) continue;
      const join = dataset.joins[tableName];
      if (join) {
        joins.push(join);
      }
    }
    return joins;
  }

  listDatasetSummaries(): DatasetSummary[] {
    return this.getAllDatasets().map((ds) => ({
      id: ds.id,
      name: ds.name,
      description: ds.description,
      tables: ds.allowedTables,
      metrics: Object.values(ds.metrics).map((m) => ({
        name: m.name,
        label: m.label,
        description: m.description,
        format: m.format,
      })),
      dimensions: Object.values(ds.dimensions).map((d) => ({
        name: d.name,
        label: d.label,
        description: d.description,
      })),
    }));
  }

  getSuggestedQuestions(): SuggestedQuestion[] {
    return SUGGESTED_QUESTIONS;
  }

  buildSemanticCatalogForPrompt(): string {
    return this.getAllDatasets()
      .map((ds) => {
        const metricsList = Object.values(ds.metrics)
          .map((m) => `  - ${m.name} (${m.format}): ${m.description}`)
          .join('\n');
        const dimsList = Object.values(ds.dimensions)
          .map((d) => {
            const values = d.allowedValues ? ` [values: ${d.allowedValues.join(', ')}]` : '';
            return `  - ${d.name} (${d.dataType}, ops: ${d.allowedOperators.join('/')}): ${d.description}${values}`;
          })
          .join('\n');
        return `Dataset "${ds.id}" — ${ds.name}\nDescription: ${ds.description}\nDate field: ${ds.dateField}\nMetrics:\n${metricsList}\nDimensions:\n${dimsList}`;
      })
      .join('\n\n');
  }
}
