import type { MetricDefinition } from '../types/semantic.types';

export const ONBOARDING_METRICS: Record<string, MetricDefinition> = {
  total_applications: {
    name: 'total_applications',
    label: 'Total Applications',
    description: 'Total count of customer onboarding applications.',
    aggregation: 'count',
    sqlExpression: 'COUNT(oa.id)::int',
    format: 'number',
    requiredTables: ['onboarding_applications'],
  },
  approved_applications: {
    name: 'approved_applications',
    label: 'Approved Applications',
    description: 'Count of onboarding applications with Approved status.',
    aggregation: 'count',
    sqlExpression:
      "COUNT(oa.id) FILTER (WHERE oa.application_status = 'Approved')::int",
    format: 'number',
    requiredTables: ['onboarding_applications'],
  },
  rejected_applications: {
    name: 'rejected_applications',
    label: 'Rejected Applications',
    description: 'Count of onboarding applications with Rejected status.',
    aggregation: 'count',
    sqlExpression:
      "COUNT(oa.id) FILTER (WHERE oa.application_status = 'Rejected')::int",
    format: 'number',
    requiredTables: ['onboarding_applications'],
  },
  pending_applications: {
    name: 'pending_applications',
    label: 'Pending Applications',
    description:
      'Count of onboarding applications currently Submitted or Under Review.',
    aggregation: 'count',
    sqlExpression:
      "COUNT(oa.id) FILTER (WHERE oa.application_status IN ('Submitted', 'Under Review'))::int",
    format: 'number',
    requiredTables: ['onboarding_applications'],
  },
  approval_rate: {
    name: 'approval_rate',
    label: 'Approval Rate (%)',
    description:
      'Percentage of onboarding applications approved (Approved / Total * 100), guarded against zero division.',
    aggregation: 'rate',
    sqlExpression:
      "COALESCE(ROUND((COUNT(oa.id) FILTER (WHERE oa.application_status = 'Approved')::numeric * 100.0) / NULLIF(COUNT(oa.id), 0), 2), 0)",
    format: 'percentage',
    requiredTables: ['onboarding_applications'],
  },
  rejection_rate: {
    name: 'rejection_rate',
    label: 'Rejection Rate (%)',
    description:
      'Percentage of onboarding applications rejected (Rejected / Total * 100), guarded against zero division.',
    aggregation: 'rate',
    sqlExpression:
      "COALESCE(ROUND((COUNT(oa.id) FILTER (WHERE oa.application_status = 'Rejected')::numeric * 100.0) / NULLIF(COUNT(oa.id), 0), 2), 0)",
    format: 'percentage',
    requiredTables: ['onboarding_applications'],
  },
  avg_processing_days: {
    name: 'avg_processing_days',
    label: 'Avg Processing Time (Days)',
    description: 'Average number of days taken to process onboarding applications.',
    aggregation: 'avg',
    sqlExpression: 'COALESCE(ROUND(AVG(oa.processing_days)::numeric, 2), 0)',
    format: 'decimal',
    requiredTables: ['onboarding_applications'],
  },
};

export const TRANSACTION_METRICS: Record<string, MetricDefinition> = {
  total_transaction_value: {
    name: 'total_transaction_value',
    label: 'Total Transaction Value',
    description:
      'Sum of transaction amounts for successful banking transactions (exact decimal arithmetic).',
    aggregation: 'sum',
    sqlExpression:
      "COALESCE(SUM(t.transaction_amount) FILTER (WHERE t.transaction_status = 'Success'), 0)::numeric(18,2)",
    format: 'currency',
    requiredTables: ['transactions'],
  },
  total_transaction_count: {
    name: 'total_transaction_count',
    label: 'Total Transactions',
    description: 'Total count of banking transactions across all statuses.',
    aggregation: 'count',
    sqlExpression: 'COUNT(t.id)::int',
    format: 'number',
    requiredTables: ['transactions'],
  },
  successful_transaction_count: {
    name: 'successful_transaction_count',
    label: 'Successful Transactions',
    description: 'Count of banking transactions with Success status.',
    aggregation: 'count',
    sqlExpression:
      "COUNT(t.id) FILTER (WHERE t.transaction_status = 'Success')::int",
    format: 'number',
    requiredTables: ['transactions'],
  },
  avg_transaction_value: {
    name: 'avg_transaction_value',
    label: 'Avg Transaction Value',
    description: 'Average amount of successful banking transactions.',
    aggregation: 'avg',
    sqlExpression:
      "COALESCE(ROUND(AVG(t.transaction_amount) FILTER (WHERE t.transaction_status = 'Success')::numeric, 2), 0)",
    format: 'currency',
    requiredTables: ['transactions'],
  },
  failed_transaction_count: {
    name: 'failed_transaction_count',
    label: 'Failed Transactions',
    description: 'Count of transactions with Failed status.',
    aggregation: 'count',
    sqlExpression:
      "COUNT(t.id) FILTER (WHERE t.transaction_status = 'Failed')::int",
    format: 'number',
    requiredTables: ['transactions'],
  },
  failure_rate: {
    name: 'failure_rate',
    label: 'Failure Rate (%)',
    description: 'Percentage of transactions that failed (Failed / Total * 100).',
    aggregation: 'rate',
    sqlExpression:
      "COALESCE(ROUND((COUNT(t.id) FILTER (WHERE t.transaction_status = 'Failed')::numeric * 100.0) / NULLIF(COUNT(t.id), 0), 2), 0)",
    format: 'percentage',
    requiredTables: ['transactions'],
  },
};

export const CUSTOMER_BRANCH_METRICS: Record<string, MetricDefinition> = {
  customer_count: {
    name: 'customer_count',
    label: 'Total Customers',
    description: 'Total count of registered bank customers.',
    aggregation: 'count',
    sqlExpression: 'COUNT(c.id)::int',
    format: 'number',
    requiredTables: ['customers'],
  },
};
