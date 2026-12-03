import { Injectable } from '@nestjs/common';
import type {
  AnalyticalQueryPlan,
  QueryFilter,
  QueryPlanResult,
  VisualizationType,
} from '@cda/shared';
import type {
  IAIProvider,
  NarrativeGenerationInput,
  QueryPlanningInput,
} from '../interfaces/ai-provider.interface';

const SEGMENT_MAP: Array<{ pattern: RegExp; value: 'Retail' | 'SME' | 'Corporate' | 'Enterprise' }> = [
  { pattern: /\bretail\b/i, value: 'Retail' },
  { pattern: /\bsme\b/i, value: 'SME' },
  { pattern: /\bcorporate\b/i, value: 'Corporate' },
  { pattern: /\benterprise\b/i, value: 'Enterprise' },
];

const REGION_MAP: Array<{ pattern: RegExp; value: 'North' | 'South' | 'East' | 'West' | 'Central' }> = [
  { pattern: /\bnorth\b/i, value: 'North' },
  { pattern: /\bsouth\b/i, value: 'South' },
  { pattern: /\beast\b/i, value: 'East' },
  { pattern: /\bwest\b/i, value: 'West' },
  { pattern: /\bcentral\b/i, value: 'Central' },
];

const TX_TYPE_MAP: Array<{ pattern: RegExp; value: 'Deposit' | 'Withdrawal' | 'Transfer' | 'Payment' }> = [
  { pattern: /\bdeposits?\b/i, value: 'Deposit' },
  { pattern: /\bwithdrawals?\b/i, value: 'Withdrawal' },
  { pattern: /\btransfers?\b/i, value: 'Transfer' },
  { pattern: /\bpayments?\b/i, value: 'Payment' },
];

@Injectable()
export class MockQueryPlannerService implements IAIProvider {
  public readonly providerName = 'mock' as const;

  async planQuery(input: QueryPlanningInput): Promise<QueryPlanResult> {
    const q = input.question.trim();
    const lower = q.toLowerCase();

    // 1. Unsupported domain guard (non-banking topics)
    if (
      /\b(weather|forecast|recipe|movie|stock price|bitcoin|crypto|payroll|employee salary|joke|poem|translate)\b/i.test(
        lower,
      )
    ) {
      return {
        status: 'unsupported',
        message:
          'I specialize in banking onboarding, transaction, and customer analytics. I cannot answer questions outside these registered datasets.',
        supportedCapabilities: [
          'Onboarding application trends, volumes, approval/rejection rates, and processing times',
          'Transaction values, counts, trends, failure rates, and top customer rankings',
          'Branch, region, and customer segment comparisons (Retail, SME, Corporate, Enterprise)',
        ],
      };
    }

    // 2. Follow-up handling when previousQueryPlan exists
    if (input.previousQueryPlan) {
      const followUp = this.tryBuildFollowUpPlan(q, lower, input.previousQueryPlan);
      if (followUp) {
        return followUp;
      }
    }

    // Extract common modifiers
    const detectedSegments = SEGMENT_MAP.filter((s) => s.pattern.test(lower)).map((s) => s.value);
    const detectedRegions = REGION_MAP.filter((r) => r.pattern.test(lower)).map((r) => r.value);
    const detectedTxTypes = TX_TYPE_MAP.filter((t) => t.pattern.test(lower)).map((t) => t.value);
    const topN = this.extractTopN(lower);
    const requestedViz = this.extractRequestedVisualization(lower);

    // 3. Primary Use Case 1: Monthly onboarding applications by customer segment
    if (
      /monthly|by month|over time|trend/.test(lower) &&
      /(onboarding|application)/.test(lower)
    ) {
      const filters: QueryFilter[] = [];
      this.appendSegmentFilter(filters, detectedSegments);
      this.appendRegionFilter(filters, detectedRegions);
      const relative = this.extractRelativeDate(lower);
      if (relative) {
        filters.push({ field: 'application_date', operator: 'relative_date', value: relative });
      }

      const includeSegment = /segment|retail|sme|corporate|enterprise/.test(lower) || detectedSegments.length === 0;
      const dimensions = includeSegment
        ? [{ name: 'month' }, { name: 'customer_segment' }]
        : [{ name: 'month' }];

      return {
        status: 'plan',
        intent: 'trend',
        dataset: 'onboarding',
        metrics: [{ name: 'total_applications', aggregation: 'count' }],
        dimensions,
        filters,
        sort: [{ field: 'month', direction: 'asc' }],
        limit: 200,
        visualization: {
          type: requestedViz ?? 'line',
          title: includeSegment
            ? 'Monthly Onboarding Applications by Customer Segment'
            : 'Monthly Onboarding Applications',
          xAxis: 'month',
          yAxis: 'total_applications',
          series: includeSegment ? 'customer_segment' : undefined,
        },
      };
    }

    // 4. Primary Use Cases 2 & 8: Branch rejection rate comparison / highest rejection rate
    if (
      /rejection/.test(lower) &&
      (/branch/.test(lower) || /highest|top|compare|rate/.test(lower))
    ) {
      const bySegment = /segment/.test(lower) && !/branch/.test(lower);
      const groupDim = bySegment ? 'customer_segment' : 'branch_name';
      const filters: QueryFilter[] = [];
      this.appendSegmentFilter(filters, detectedSegments);
      this.appendRegionFilter(filters, detectedRegions);

      return {
        status: 'plan',
        intent: /highest|top/.test(lower) ? 'ranking' : 'comparison',
        dataset: 'onboarding',
        metrics: [
          { name: 'rejection_rate', aggregation: 'rate' },
          { name: 'rejected_applications', aggregation: 'count' },
          { name: 'total_applications', aggregation: 'count' },
        ],
        dimensions: [{ name: groupDim }],
        filters,
        sort: [{ field: 'rejection_rate', direction: 'desc' }],
        limit: topN ?? (bySegment ? 10 : 20),
        visualization: {
          type: requestedViz ?? 'bar',
          title: bySegment
            ? 'Application Rejection Rate by Customer Segment'
            : 'Application Rejection Rate by Branch',
          xAxis: groupDim,
          yAxis: 'rejection_rate',
        },
      };
    }

    // 5. Primary Use Case 7: Which customer segment has the highest approval rate?
    if (/approval rate|approved/.test(lower) && /(segment|branch|onboarding|application|highest|compare)/.test(lower)) {
      const byBranch = /branch/.test(lower) && !/segment/.test(lower);
      const groupDim = byBranch ? 'branch_name' : 'customer_segment';
      const filters: QueryFilter[] = [];
      this.appendSegmentFilter(filters, detectedSegments);
      this.appendRegionFilter(filters, detectedRegions);

      return {
        status: 'plan',
        intent: 'comparison',
        dataset: 'onboarding',
        metrics: [
          { name: 'approval_rate', aggregation: 'rate' },
          { name: 'approved_applications', aggregation: 'count' },
          { name: 'total_applications', aggregation: 'count' },
        ],
        dimensions: [{ name: groupDim }],
        filters,
        sort: [{ field: 'approval_rate', direction: 'desc' }],
        limit: topN ?? 20,
        visualization: {
          type: requestedViz ?? 'bar',
          title: byBranch
            ? 'Onboarding Approval Rate by Branch'
            : 'Onboarding Approval Rate by Customer Segment',
          xAxis: groupDim,
          yAxis: 'approval_rate',
        },
      };
    }

    // 6. Primary Use Case 9: Average onboarding processing time by branch
    if (/processing (time|days)/.test(lower)) {
      const bySegment = /segment/.test(lower) && !/branch/.test(lower);
      const groupDim = bySegment ? 'customer_segment' : 'branch_name';
      const filters: QueryFilter[] = [];
      this.appendSegmentFilter(filters, detectedSegments);
      this.appendRegionFilter(filters, detectedRegions);

      return {
        status: 'plan',
        intent: 'comparison',
        dataset: 'onboarding',
        metrics: [
          { name: 'avg_processing_days', aggregation: 'avg' },
          { name: 'total_applications', aggregation: 'count' },
        ],
        dimensions: [{ name: groupDim }],
        filters,
        sort: [{ field: 'avg_processing_days', direction: 'desc' }],
        limit: topN ?? 20,
        visualization: {
          type: requestedViz ?? 'bar',
          title: bySegment
            ? 'Average Onboarding Processing Time by Customer Segment'
            : 'Average Onboarding Processing Time by Branch',
          xAxis: groupDim,
          yAxis: 'avg_processing_days',
        },
      };
    }

    // 7. Primary Use Case 3: Compare retail and SME onboarding volumes (or segment volumes)
    if (
      /(onboarding|application)/.test(lower) &&
      (/compare|volume|segment|retail|sme|corporate|enterprise/.test(lower))
    ) {
      const filters: QueryFilter[] = [];
      this.appendSegmentFilter(filters, detectedSegments);
      this.appendRegionFilter(filters, detectedRegions);

      return {
        status: 'plan',
        intent: 'comparison',
        dataset: 'onboarding',
        metrics: [
          { name: 'total_applications', aggregation: 'count' },
          { name: 'approved_applications', aggregation: 'count' },
          { name: 'rejected_applications', aggregation: 'count' },
        ],
        dimensions: [{ name: 'customer_segment' }],
        filters,
        sort: [{ field: 'total_applications', direction: 'desc' }],
        limit: 20,
        visualization: {
          type: requestedViz ?? 'bar',
          title:
            detectedSegments.length >= 2
              ? `${detectedSegments.join(' vs ')} Onboarding Application Volumes`
              : 'Onboarding Application Volumes by Customer Segment',
          xAxis: 'customer_segment',
          yAxis: 'total_applications',
        },
      };
    }

    // 8. Detailed onboarding applications table
    if (/(list|show|recent|detail|records)/.test(lower) && /(application|onboarding)/.test(lower)) {
      const filters: QueryFilter[] = [];
      this.appendSegmentFilter(filters, detectedSegments);
      this.appendRegionFilter(filters, detectedRegions);

      return {
        status: 'plan',
        intent: 'detail',
        dataset: 'onboarding',
        metrics: [{ name: 'avg_processing_days', aggregation: 'avg' }],
        dimensions: [
          { name: 'application_reference' },
          { name: 'customer_name' },
          { name: 'customer_segment' },
          { name: 'application_status' },
        ],
        filters,
        sort: [{ field: 'application_reference', direction: 'desc' }],
        limit: topN ?? 25,
        visualization: {
          type: 'table',
          title: 'Onboarding Application Records',
        },
      };
    }

    // 9. Total onboarding applications KPI
    if (/(total|how many|count)/.test(lower) && /(onboarding|application)/.test(lower)) {
      const filters: QueryFilter[] = [];
      this.appendSegmentFilter(filters, detectedSegments);
      this.appendRegionFilter(filters, detectedRegions);
      const relative = this.extractRelativeDate(lower);
      if (relative) {
        filters.push({ field: 'application_date', operator: 'relative_date', value: relative });
      }

      return {
        status: 'plan',
        intent: 'kpi',
        dataset: 'onboarding',
        metrics: [
          { name: 'total_applications', aggregation: 'count' },
          { name: 'approval_rate', aggregation: 'rate' },
          { name: 'rejection_rate', aggregation: 'rate' },
        ],
        dimensions: [],
        filters,
        sort: [],
        limit: 1,
        visualization: {
          type: 'kpi',
          title: 'Onboarding Applications Summary',
        },
      };
    }

    // 10. Primary Use Case 4: Top five customers by transaction value
    if (/customer/.test(lower) && /transaction/.test(lower) && /(top|highest|largest|value|volume)/.test(lower)) {
      const filters: QueryFilter[] = [];
      this.appendSegmentFilter(filters, detectedSegments);
      this.appendRegionFilter(filters, detectedRegions);
      this.appendTxTypeFilter(filters, detectedTxTypes);

      return {
        status: 'plan',
        intent: 'ranking',
        dataset: 'transactions',
        metrics: [
          { name: 'total_transaction_value', aggregation: 'sum' },
          { name: 'total_transaction_count', aggregation: 'count' },
          { name: 'avg_transaction_value', aggregation: 'avg' },
        ],
        dimensions: [{ name: 'customer_name' }, { name: 'customer_segment' }],
        filters,
        sort: [{ field: 'total_transaction_value', direction: 'desc' }],
        limit: topN ?? 5,
        visualization: {
          type: requestedViz ?? 'table_and_bar',
          title: `Top ${topN ?? 5} Customers by Transaction Value`,
          xAxis: 'customer_name',
          yAxis: 'total_transaction_value',
        },
      };
    }

    // 11. Primary Use Case 6: Monthly transaction trends for the last six months
    if (/(monthly|trend|over time|by month)/.test(lower) && /transaction/.test(lower)) {
      const filters: QueryFilter[] = [];
      const relative = this.extractRelativeDate(lower) ?? 'last_6_months';
      filters.push({ field: 'transaction_date', operator: 'relative_date', value: relative });
      this.appendSegmentFilter(filters, detectedSegments);
      this.appendRegionFilter(filters, detectedRegions);
      this.appendTxTypeFilter(filters, detectedTxTypes);

      const bySegment = /segment/.test(lower);
      return {
        status: 'plan',
        intent: 'trend',
        dataset: 'transactions',
        metrics: [
          { name: 'total_transaction_value', aggregation: 'sum' },
          { name: 'total_transaction_count', aggregation: 'count' },
        ],
        dimensions: bySegment
          ? [{ name: 'month' }, { name: 'customer_segment' }]
          : [{ name: 'month' }],
        filters,
        sort: [{ field: 'month', direction: 'asc' }],
        limit: 100,
        visualization: {
          type: requestedViz ?? 'line',
          title:
            relative === 'last_6_months'
              ? 'Monthly Transaction Trends (Last 6 Months)'
              : 'Monthly Transaction Trends',
          xAxis: 'month',
          yAxis: 'total_transaction_value',
          series: bySegment ? 'customer_segment' : undefined,
        },
      };
    }

    // 12. Primary Use Case 10: Which branches have the highest transaction volumes?
    if (/branch/.test(lower) && /transaction/.test(lower)) {
      const filters: QueryFilter[] = [];
      this.appendSegmentFilter(filters, detectedSegments);
      this.appendRegionFilter(filters, detectedRegions);
      this.appendTxTypeFilter(filters, detectedTxTypes);
      const relative = this.extractRelativeDate(lower);
      if (relative) {
        filters.push({ field: 'transaction_date', operator: 'relative_date', value: relative });
      }

      const sortByCount = /count|number of transactions/.test(lower) && !/value/.test(lower);
      const primaryMetric = sortByCount ? 'total_transaction_count' : 'total_transaction_value';

      return {
        status: 'plan',
        intent: 'ranking',
        dataset: 'transactions',
        metrics: [
          { name: 'total_transaction_value', aggregation: 'sum' },
          { name: 'total_transaction_count', aggregation: 'count' },
          { name: 'avg_transaction_value', aggregation: 'avg' },
        ],
        dimensions: [{ name: 'branch_name' }],
        filters,
        sort: [{ field: primaryMetric, direction: 'desc' }],
        limit: topN ?? 10,
        visualization: {
          type: requestedViz ?? 'bar',
          title: 'Top Branches by Transaction Volume',
          xAxis: 'branch_name',
          yAxis: primaryMetric,
        },
      };
    }

    // 13. Primary Use Case 5: What is the total transaction value this month? (KPI)
    if (
      /transaction/.test(lower) &&
      (/(total|sum|what is|how much|average|failed)/.test(lower) || /this month|last month/.test(lower)) &&
      !/by (branch|segment|type|customer)/.test(lower)
    ) {
      const filters: QueryFilter[] = [];
      const relative = this.extractRelativeDate(lower);
      if (relative) {
        filters.push({ field: 'transaction_date', operator: 'relative_date', value: relative });
      }
      this.appendSegmentFilter(filters, detectedSegments);
      this.appendRegionFilter(filters, detectedRegions);
      this.appendTxTypeFilter(filters, detectedTxTypes);

      return {
        status: 'plan',
        intent: 'kpi',
        dataset: 'transactions',
        metrics: [
          { name: 'total_transaction_value', aggregation: 'sum' },
          { name: 'total_transaction_count', aggregation: 'count' },
          { name: 'avg_transaction_value', aggregation: 'avg' },
          { name: 'failed_transaction_count', aggregation: 'count' },
        ],
        dimensions: [],
        filters,
        sort: [],
        limit: 1,
        visualization: {
          type: 'kpi',
          title:
            relative === 'this_month'
              ? 'Total Transaction Value — This Month'
              : 'Transaction Performance Overview',
        },
      };
    }

    // 14. Transactions by type or segment
    if (/transaction/.test(lower) && /(type|segment|status)/.test(lower)) {
      const dim = /type/.test(lower)
        ? 'transaction_type'
        : /status/.test(lower)
          ? 'transaction_status'
          : 'customer_segment';
      const filters: QueryFilter[] = [];
      this.appendSegmentFilter(filters, detectedSegments);
      this.appendRegionFilter(filters, detectedRegions);

      return {
        status: 'plan',
        intent: 'comparison',
        dataset: 'transactions',
        metrics: [
          { name: 'total_transaction_value', aggregation: 'sum' },
          { name: 'total_transaction_count', aggregation: 'count' },
        ],
        dimensions: [{ name: dim }],
        filters,
        sort: [{ field: 'total_transaction_value', direction: 'desc' }],
        limit: 20,
        visualization: {
          type: requestedViz ?? 'bar',
          title: `Transactions by ${dim.replace(/_/g, ' ')}`,
          xAxis: dim,
          yAxis: 'total_transaction_value',
        },
      };
    }

    // 15. Customer directory count by segment
    if (/customer/.test(lower) && /(segment|how many|count|breakdown|distribution)/.test(lower)) {
      return {
        status: 'plan',
        intent: 'comparison',
        dataset: 'customers_branches',
        metrics: [{ name: 'customer_count', aggregation: 'count' }],
        dimensions: [{ name: 'customer_segment' }],
        filters: [],
        sort: [{ field: 'customer_count', direction: 'desc' }],
        limit: 20,
        visualization: {
          type: requestedViz ?? 'bar',
          title: 'Customer Distribution by Segment',
          xAxis: 'customer_segment',
          yAxis: 'customer_count',
        },
      };
    }

    // 16. Ambiguous / unrecognized question -> ask for clarification
    return {
      status: 'clarification',
      message:
        'Could you clarify which banking metric or dataset you would like to analyze? I can report on onboarding applications, banking transactions, branch performance, and customer segments.',
      suggestedQuestions: [
        'Show monthly onboarding applications by customer segment.',
        'Which branches have the highest rejection rate?',
        'Show the top five customers by transaction value.',
        'What is the total transaction value this month?',
      ],
    };
  }

  async generateNarrative(input: NarrativeGenerationInput): Promise<string> {
    const { rows, queryPlan, datasetName, kpis } = input;
    if (rows.length === 0) {
      return `No matching records were found in ${datasetName} for the selected criteria. Try broadening your filters or date range.`;
    }

    if (kpis && kpis.length > 0 && queryPlan.dimensions.length === 0) {
      const primary = kpis[0];
      const secondary = kpis
        .slice(1)
        .map((k) => `${k.label.toLowerCase()} of ${k.formattedValue}`)
        .join(', ');
      return secondary
        ? `${queryPlan.visualization.title ?? datasetName} stands at ${primary.formattedValue} (${primary.label}), alongside ${secondary}.`
        : `${primary.label} is ${primary.formattedValue} across the selected period.`;
    }

    const primaryMetric = queryPlan.metrics[0]?.name;
    const primaryDimension = queryPlan.dimensions[0]?.name;
    if (!primaryMetric || !primaryDimension) {
      return `Returned ${rows.length} records from ${datasetName}.`;
    }

    // Trend narrative (month dimension)
    if (primaryDimension === 'month') {
      const months = Array.from(new Set(rows.map((r) => String(r[primaryDimension] ?? '')))).sort();
      const total = rows.reduce((sum, r) => sum + Number(r[primaryMetric] ?? 0), 0);
      const firstMonth = months[0];
      const lastMonth = months[months.length - 1];
      const formattedTotal = this.formatMetricValue(primaryMetric, total);
      const hasSeries = queryPlan.dimensions.length > 1;
      return `Across ${months.length} months (${firstMonth} to ${lastMonth}), total ${this.humanize(primaryMetric)} reached ${formattedTotal}${hasSeries ? ` segmented by ${this.humanize(queryPlan.dimensions[1].name)}` : ''}. Use the interactive chart or table below to inspect monthly variations.`;
    }

    // Ranking / Comparison narrative
    const sorted = [...rows].sort(
      (a, b) => Number(b[primaryMetric] ?? 0) - Number(a[primaryMetric] ?? 0),
    );
    const leader = sorted[0];
    const runnerUp = sorted[1];
    const leaderName = String(leader[primaryDimension] ?? 'Top item');
    const leaderVal = this.formatMetricValue(primaryMetric, Number(leader[primaryMetric] ?? 0));

    if (runnerUp) {
      const runnerName = String(runnerUp[primaryDimension] ?? 'Second item');
      const runnerVal = this.formatMetricValue(
        primaryMetric,
        Number(runnerUp[primaryMetric] ?? 0),
      );
      return `${leaderName} leads ${this.humanize(primaryMetric)} at ${leaderVal}, followed by ${runnerName} at ${runnerVal} across ${rows.length} ${this.humanize(primaryDimension)} entries analyzed in ${datasetName}.`;
    }

    return `${leaderName} recorded ${this.humanize(primaryMetric)} of ${leaderVal} in ${datasetName}.`;
  }

  private tryBuildFollowUpPlan(
    rawQuestion: string,
    lower: string,
    previous: AnalyticalQueryPlan,
  ): AnalyticalQueryPlan | null {
    const cloned: AnalyticalQueryPlan = JSON.parse(JSON.stringify(previous));

    // A) Pure visualization change: "show it as a bar chart", "switch to line chart", "as a table"
    const requestedViz = this.extractRequestedVisualization(lower);
    const isVizOnly =
      requestedViz !== undefined &&
      rawQuestion.length < 70 &&
      /(as a|switch to|change to|show as|convert to|view as|chart|table)/i.test(lower) &&
      !/(rejection|approval|processing|transaction|onboarding|only|filter|segment|branch|top)/.test(
        lower,
      );

    if (isVizOnly && requestedViz) {
      cloned.visualization = {
        ...cloned.visualization,
        type: requestedViz,
      };
      return cloned;
    }

    // B) Filter narrowing follow-up: "Only show SME", "Filter to Retail", "Only East region", "For the last 6 months"
    const detectedSegments = SEGMENT_MAP.filter((s) => s.pattern.test(lower)).map((s) => s.value);
    const detectedRegions = REGION_MAP.filter((r) => r.pattern.test(lower)).map((r) => r.value);
    const relativeDate = this.extractRelativeDate(lower);
    const topN = this.extractTopN(lower);

    const looksLikeFollowUp =
      /^(only|just|filter|now|what about|how about|show only|restrict|exclude|narrow|top \d+|sort|limit|instead|switch|change|make it|for the last|in the)/i.test(
        lower,
      ) ||
      (rawQuestion.length < 50 &&
        (detectedSegments.length > 0 ||
          detectedRegions.length > 0 ||
          requestedViz !== undefined ||
          topN !== undefined ||
          relativeDate !== undefined));

    if (!looksLikeFollowUp) {
      return null;
    }

    let modified = false;

    if (detectedSegments.length > 0) {
      cloned.filters = cloned.filters.filter((f) => f.field !== 'customer_segment');
      this.appendSegmentFilter(cloned.filters, detectedSegments);
      // If narrowed to a single segment and series was customer_segment, keep dimension clean
      if (detectedSegments.length === 1 && cloned.visualization.series === 'customer_segment') {
        cloned.visualization.title = `${cloned.visualization.title ?? 'Analytics'} (${detectedSegments[0]} Only)`;
      }
      modified = true;
    }

    if (detectedRegions.length > 0 && previous.dataset !== 'customers_branches') {
      cloned.filters = cloned.filters.filter((f) => f.field !== 'region');
      this.appendRegionFilter(cloned.filters, detectedRegions);
      cloned.visualization.title = `${cloned.visualization.title ?? 'Analytics'} (${detectedRegions.join(', ')} Region)`;
      modified = true;
    }

    if (relativeDate) {
      const dateField =
        previous.dataset === 'onboarding'
          ? 'application_date'
          : previous.dataset === 'transactions'
            ? 'transaction_date'
            : 'registration_date';
      cloned.filters = cloned.filters.filter((f) => f.field !== dateField);
      cloned.filters.push({ field: dateField, operator: 'relative_date', value: relativeDate });
      modified = true;
    }

    if (topN !== undefined) {
      cloned.limit = topN;
      modified = true;
    }

    if (requestedViz !== undefined) {
      cloned.visualization = { ...cloned.visualization, type: requestedViz };
      modified = true;
    }

    if (/\bascending\b|\blowest\b/.test(lower) && cloned.sort.length > 0) {
      cloned.sort[0].direction = 'asc';
      modified = true;
    } else if (/\bdescending\b|\bhighest\b/.test(lower) && cloned.sort.length > 0) {
      cloned.sort[0].direction = 'desc';
      modified = true;
    }

    return modified ? cloned : null;
  }

  private appendSegmentFilter(filters: QueryFilter[], segments: string[]): void {
    if (segments.length === 1) {
      filters.push({ field: 'customer_segment', operator: 'eq', value: segments[0] });
    } else if (segments.length > 1) {
      filters.push({ field: 'customer_segment', operator: 'in', value: segments });
    }
  }

  private appendRegionFilter(filters: QueryFilter[], regions: string[]): void {
    if (regions.length === 1) {
      filters.push({ field: 'region', operator: 'eq', value: regions[0] });
    } else if (regions.length > 1) {
      filters.push({ field: 'region', operator: 'in', value: regions });
    }
  }

  private appendTxTypeFilter(filters: QueryFilter[], types: string[]): void {
    if (types.length === 1) {
      filters.push({ field: 'transaction_type', operator: 'eq', value: types[0] });
    } else if (types.length > 1) {
      filters.push({ field: 'transaction_type', operator: 'in', value: types });
    }
  }

  private extractTopN(lower: string): number | undefined {
    const wordNumbers: Record<string, number> = {
      three: 3,
      five: 5,
      ten: 10,
      fifteen: 15,
      twenty: 20,
    };
    const numericMatch = lower.match(/\btop\s+(\d{1,3})\b/);
    if (numericMatch) {
      return Math.min(500, Math.max(1, Number(numericMatch[1])));
    }
    const wordMatch = lower.match(/\btop\s+(three|five|ten|fifteen|twenty)\b/);
    if (wordMatch) {
      return wordNumbers[wordMatch[1]];
    }
    return undefined;
  }

  private extractRelativeDate(lower: string): string | undefined {
    if (/this month|current month/.test(lower)) return 'this_month';
    if (/last month|previous month/.test(lower)) return 'last_month';
    if (/last\s+(30|thirty)\s+days/.test(lower)) return 'last_30_days';
    if (/last\s+(3|three)\s+months/.test(lower)) return 'last_3_months';
    if (/last\s+(6|six)\s+months/.test(lower)) return 'last_6_months';
    if (/last\s+(12|twelve)\s+months|past year/.test(lower)) return 'last_12_months';
    if (/this year|year to date|ytd/.test(lower)) return 'this_year';
    return undefined;
  }

  private extractRequestedVisualization(lower: string): VisualizationType | undefined {
    if (/\bbar\s*chart\b|\bbar\s*graph\b/.test(lower)) return 'bar';
    if (/\bline\s*chart\b|\bline\s*graph\b/.test(lower)) return 'line';
    if (/\btable\b/.test(lower) && !/\bchart\b/.test(lower)) return 'table';
    if (/\bkpi\b/.test(lower)) return 'kpi';
    return undefined;
  }

  private formatMetricValue(metricName: string, val: number): string {
    if (metricName.includes('value') || metricName.includes('amount')) {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        maximumFractionDigits: 2,
      }).format(val);
    }
    if (metricName.includes('rate')) {
      return `${val.toFixed(2)}%`;
    }
    if (metricName.includes('days')) {
      return `${val.toFixed(2)} days`;
    }
    return new Intl.NumberFormat('en-US').format(val);
  }

  private humanize(name: string): string {
    return name.replace(/_/g, ' ');
  }
}
