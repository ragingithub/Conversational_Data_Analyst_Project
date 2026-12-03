import 'dotenv/config';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { sql } from 'drizzle-orm';
import {
  branches,
  customers,
  onboardingApplications,
  transactions,
  type CustomerSegment,
  type ApplicationStatus,
  type TransactionType,
  type TransactionStatus,
} from '../schema';

/**
 * Deterministic PRNG (Mulberry32) so seed runs produce repeatable analytics.
 */
function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickWeighted<T>(rng: () => number, items: Array<{ value: T; weight: number }>): T {
  const total = items.reduce((acc, item) => acc + item.weight, 0);
  let r = rng() * total;
  for (const item of items) {
    r -= item.weight;
    if (r <= 0) return item.value;
  }
  return items[items.length - 1].value;
}

function formatDate(d: Date): string {
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const BRANCH_SEED = [
  { code: 'BR-001', name: 'Manhattan Financial Center', city: 'New York', region: 'East', manager: 'Elena Rostova', rejectBias: 0.14, speedBias: 4 },
  { code: 'BR-002', name: 'Midtown Commercial Hub', city: 'New York', region: 'East', manager: 'Marcus Vance', rejectBias: 0.19, speedBias: 6 },
  { code: 'BR-003', name: 'Boston Harbor Branch', city: 'Boston', region: 'East', manager: 'Claire Thornton', rejectBias: 0.12, speedBias: 4 },
  { code: 'BR-004', name: 'Philadelphia Liberty Plaza', city: 'Philadelphia', region: 'East', manager: 'David Sterling', rejectBias: 0.24, speedBias: 8 },
  { code: 'BR-005', name: 'Chicago Loop Tower', city: 'Chicago', region: 'North', manager: 'Hannah Lindqvist', rejectBias: 0.16, speedBias: 5 },
  { code: 'BR-006', name: 'Detroit Metro Banking', city: 'Detroit', region: 'North', manager: 'Samuel Okafor', rejectBias: 0.29, speedBias: 10 },
  { code: 'BR-007', name: 'Minneapolis Northstar', city: 'Minneapolis', region: 'North', manager: 'Rachel Kim', rejectBias: 0.11, speedBias: 3 },
  { code: 'BR-008', name: 'Cleveland Lakefront', city: 'Cleveland', region: 'North', manager: 'Gregory Shaw', rejectBias: 0.22, speedBias: 7 },
  { code: 'BR-009', name: 'Atlanta Peachtree Center', city: 'Atlanta', region: 'South', manager: 'Nadia Al-Mansoor', rejectBias: 0.17, speedBias: 5 },
  { code: 'BR-010', name: 'Miami Brickell Financial', city: 'Miami', region: 'South', manager: 'Carlos Mendoza', rejectBias: 0.27, speedBias: 9 },
  { code: 'BR-011', name: 'Charlotte Uptown Plaza', city: 'Charlotte', region: 'South', manager: 'Victoria Brooks', rejectBias: 0.13, speedBias: 4 },
  { code: 'BR-012', name: 'Houston Energy Corridor', city: 'Houston', region: 'South', manager: 'Trevor Caldwell', rejectBias: 0.21, speedBias: 7 },
  { code: 'BR-013', name: 'Dallas Arts District', city: 'Dallas', region: 'Central', manager: 'Priya Subramanian', rejectBias: 0.15, speedBias: 5 },
  { code: 'BR-014', name: 'Denver Mile High Center', city: 'Denver', region: 'Central', manager: 'Owen Gallagher', rejectBias: 0.14, speedBias: 4 },
  { code: 'BR-015', name: 'Austin Tech Corridor', city: 'Austin', region: 'Central', manager: 'Sophia Patel', rejectBias: 0.10, speedBias: 3 },
  { code: 'BR-016', name: 'Kansas City Heartland', city: 'Kansas City', region: 'Central', manager: 'Daniel Morales', rejectBias: 0.25, speedBias: 8 },
  { code: 'BR-017', name: 'San Francisco Embarcadero', city: 'San Francisco', region: 'West', manager: 'Mei-Ling Chen', rejectBias: 0.12, speedBias: 4 },
  { code: 'BR-018', name: 'Seattle Emerald Tower', city: 'Seattle', region: 'West', manager: 'Liam Henderson', rejectBias: 0.15, speedBias: 5 },
  { code: 'BR-019', name: 'Los Angeles Century City', city: 'Los Angeles', region: 'West', manager: 'Gabriela Torres', rejectBias: 0.20, speedBias: 6 },
  { code: 'BR-020', name: 'Phoenix Desert Ridge', city: 'Phoenix', region: 'West', manager: 'Nathaniel Brooks', rejectBias: 0.26, speedBias: 9 },
];

const FIRST_NAMES = [
  'Aarav', 'Olivia', 'Liam', 'Emma', 'Noah', 'Ava', 'Ethan', 'Sophia', 'Lucas', 'Isabella',
  'Mason', 'Mia', 'Logan', 'Charlotte', 'Alexander', 'Amelia', 'Benjamin', 'Harper', 'Elijah', 'Evelyn',
  'Daniel', 'Abigail', 'Henry', 'Emily', 'Sebastian', 'Elizabeth', 'Jack', 'Sofia', 'Owen', 'Avery',
];

const LAST_NAMES = [
  'Patel', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Rodriguez', 'Martinez',
  'Hernandez', 'Lopez', 'Gonzalez', 'Wilson', 'Anderson', 'Thomas', 'Taylor', 'Moore', 'Jackson', 'Martin',
  'Lee', 'Perez', 'Thompson', 'White', 'Harris', 'Sanchez', 'Clark', 'Ramirez', 'Lewis', 'Robinson',
];

const BUSINESS_PREFIXES = [
  'Apex', 'Vanguard', 'Meridian', 'Summit', 'Horizon', 'Beacon', 'Pinnacle', 'Vertex', 'Sterling', 'Atlas',
  'Cobalt', 'Northstar', 'Crestview', 'Keystone', 'Aegis', 'Catalyst', 'Redwood', 'Silverline', 'Solstice', 'Harbor',
];

const BUSINESS_SUFFIXES: Record<'SME' | 'Corporate' | 'Enterprise', string[]> = {
  SME: ['Logistics LLC', 'Retail Group', 'Manufacturing Co', 'Consulting Partners', 'Foods & Supply', 'Tech Solutions'],
  Corporate: ['Industries Inc', 'Capital Holdings', 'Healthcare Corp', 'Energy Systems', 'Global Trading Corp'],
  Enterprise: ['Global Holdings plc', 'International Group', 'Financial Enterprises', 'Worldwide Corporation'],
};

const REJECTION_REASONS = [
  'Incomplete KYC Documentation',
  'Credit Risk Threshold Exceeded',
  'Beneficial Ownership Unverified',
  'Sanctions / PEP Screening Hold',
  'Insufficient Financial Statements',
  'Address Verification Failed',
];

const CITIES = [
  'New York', 'Boston', 'Philadelphia', 'Chicago', 'Detroit', 'Minneapolis', 'Cleveland',
  'Atlanta', 'Miami', 'Charlotte', 'Houston', 'Dallas', 'Denver', 'Austin',
  'Kansas City', 'San Francisco', 'Seattle', 'Los Angeles', 'Phoenix',
];

async function seedDatabase(): Promise<void> {
  const databaseUrl =
    process.env.DATABASE_URL ??
    'postgresql://postgres:password@localhost:5432/conversational_analytics';

  const pool = new Pool({ connectionString: databaseUrl });
  const db = drizzle(pool);
  const rng = createRng(20260315);

  console.log('Starting deterministic banking dataset seed...');

  try {
    // Clear existing analytical data for clean repeatable seeding
    await db.execute(
      sql`TRUNCATE TABLE transactions, onboarding_applications, customers, branches RESTART IDENTITY CASCADE`,
    );

    // 1. Insert 20 Branches
    const insertedBranches = await db
      .insert(branches)
      .values(
        BRANCH_SEED.map((b) => ({
          branchCode: b.code,
          branchName: b.name,
          city: b.city,
          region: b.region,
          branchManager: b.manager,
        })),
      )
      .returning({ id: branches.id, branchCode: branches.branchCode });

    console.log(`Inserted ${insertedBranches.length} branches.`);

    // 2. Insert 500 Customers
    const now = new Date();
    const currentYear = now.getUTCFullYear();
    const currentMonth = now.getUTCMonth();

    const customerRecords: Array<{
      customerCode: string;
      customerName: string;
      customerSegment: CustomerSegment;
      email: string;
      city: string;
      registrationDate: string;
    }> = [];

    for (let i = 1; i <= 500; i++) {
      const segment = pickWeighted<CustomerSegment>(rng, [
        { value: 'Retail', weight: 52 },
        { value: 'SME', weight: 26 },
        { value: 'Corporate', weight: 14 },
        { value: 'Enterprise', weight: 8 },
      ]);

      let name: string;
      let emailDomain: string;
      if (segment === 'Retail') {
        const first = FIRST_NAMES[Math.floor(rng() * FIRST_NAMES.length)];
        const last = LAST_NAMES[Math.floor(rng() * LAST_NAMES.length)];
        name = `${first} ${last}`;
        emailDomain = 'examplemail.com';
      } else {
        const prefix = BUSINESS_PREFIXES[Math.floor(rng() * BUSINESS_PREFIXES.length)];
        const suffixList = BUSINESS_SUFFIXES[segment];
        const suffix = suffixList[Math.floor(rng() * suffixList.length)];
        name = `${prefix} ${suffix} #${i}`;
        emailDomain = `${prefix.toLowerCase()}corp.example.com`;
      }

      const city = CITIES[Math.floor(rng() * CITIES.length)];
      const regDaysAgo = Math.floor(rng() * 1100) + 15;
      const regDate = new Date(Date.UTC(currentYear, currentMonth, now.getUTCDate() - regDaysAgo));

      customerRecords.push({
        customerCode: `CUST-${String(i).padStart(5, '0')}`,
        customerName: name,
        customerSegment: segment,
        email: `client.${i}@${emailDomain}`,
        city,
        registrationDate: formatDate(regDate),
      });
    }

    const insertedCustomers = await db
      .insert(customers)
      .values(customerRecords)
      .returning({
        id: customers.id,
        segment: customers.customerSegment,
      });

    console.log(`Inserted ${insertedCustomers.length} customers.`);

    // Helper: pick date across the last 12 months including current month
    const randomDateInLast12Months = (): string => {
      const monthsBack = Math.floor(rng() * 12); // 0 = current month .. 11 = 11 months ago
      const targetYear = currentYear;
      const targetMonth = currentMonth - monthsBack;
      const firstOfMonth = new Date(Date.UTC(targetYear, targetMonth, 1));
      const maxDay =
        monthsBack === 0
          ? Math.max(1, now.getUTCDate())
          : new Date(Date.UTC(firstOfMonth.getUTCFullYear(), firstOfMonth.getUTCMonth() + 1, 0)).getUTCDate();
      const day = Math.floor(rng() * maxDay) + 1;
      return formatDate(new Date(Date.UTC(firstOfMonth.getUTCFullYear(), firstOfMonth.getUTCMonth(), day)));
    };

    // 3. Insert 5,000 Onboarding Applications in batches of 500
    const segmentApprovalMultiplier: Record<string, number> = {
      Retail: 1.05,
      SME: 0.96,
      Corporate: 1.12,
      Enterprise: 1.18,
    };

    const appRows: Array<typeof onboardingApplications.$inferInsert> = [];
    for (let i = 1; i <= 5000; i++) {
      const cust = insertedCustomers[Math.floor(rng() * insertedCustomers.length)];
      const branchIdx = Math.floor(rng() * insertedBranches.length);
      const branch = insertedBranches[branchIdx];
      const branchMeta = BRANCH_SEED[branchIdx];

      const rejectProb = Math.min(
        0.42,
        Math.max(0.05, branchMeta.rejectBias / (segmentApprovalMultiplier[cust.segment] ?? 1)),
      );
      const approveProb = Math.max(0.45, 0.85 - rejectProb);
      const pendingProb = Math.max(0.05, 1 - approveProb - rejectProb);

      const status = pickWeighted<ApplicationStatus>(rng, [
        { value: 'Approved', weight: approveProb },
        { value: 'Rejected', weight: rejectProb },
        { value: 'Under Review', weight: pendingProb * 0.6 },
        { value: 'Submitted', weight: pendingProb * 0.4 },
      ]);

      const rejectionReason =
        status === 'Rejected'
          ? REJECTION_REASONS[Math.floor(rng() * REJECTION_REASONS.length)]
          : null;

      const segmentExtraDays =
        cust.segment === 'Enterprise' ? 5 : cust.segment === 'Corporate' ? 3 : cust.segment === 'SME' ? 2 : 0;
      const processingDays = Math.max(
        1,
        Math.round(branchMeta.speedBias + segmentExtraDays + (rng() * 6 - 2)),
      );

      appRows.push({
        applicationReference: `APP-2026-${String(i).padStart(6, '0')}`,
        customerId: cust.id,
        branchId: branch.id,
        applicationDate: randomDateInLast12Months(),
        applicationStatus: status,
        rejectionReason,
        processingDays,
      });
    }

    const BATCH_SIZE = 500;
    for (let i = 0; i < appRows.length; i += BATCH_SIZE) {
      await db.insert(onboardingApplications).values(appRows.slice(i, i + BATCH_SIZE));
    }
    console.log(`Inserted ${appRows.length} onboarding applications.`);

    // 4. Insert 20,000 Transactions in batches of 1,000
    // Bias transaction volume slightly toward top branches and enterprise/corporate clients
    const branchWeights = insertedBranches.map((b, idx) => ({
      value: b.id,
      weight: idx < 5 ? 2.2 : idx < 12 ? 1.3 : 0.8,
    }));

    const txRows: Array<typeof transactions.$inferInsert> = [];
    for (let i = 1; i <= 20000; i++) {
      const cust = insertedCustomers[Math.floor(rng() * insertedCustomers.length)];
      const branchId = pickWeighted(rng, branchWeights);

      const txType = pickWeighted<TransactionType>(rng, [
        { value: 'Transfer', weight: 34 },
        { value: 'Payment', weight: 30 },
        { value: 'Deposit', weight: 22 },
        { value: 'Withdrawal', weight: 14 },
      ]);

      const txStatus = pickWeighted<TransactionStatus>(rng, [
        { value: 'Success', weight: 91 },
        { value: 'Failed', weight: 6 },
        { value: 'Pending', weight: 3 },
      ]);

      // Realistic segment-scaled monetary ranges
      let minAmt = 40;
      let maxAmt = 3500;
      if (cust.segment === 'SME') {
        minAmt = 500;
        maxAmt = 28000;
      } else if (cust.segment === 'Corporate') {
        minAmt = 4000;
        maxAmt = 140000;
      } else if (cust.segment === 'Enterprise') {
        minAmt = 18000;
        maxAmt = 450000;
      }

      const amount = minAmt + Math.pow(rng(), 1.6) * (maxAmt - minAmt);

      txRows.push({
        transactionReference: `TXN-2026-${String(i).padStart(7, '0')}`,
        customerId: cust.id,
        branchId,
        transactionDate: randomDateInLast12Months(),
        transactionType: txType,
        transactionAmount: amount.toFixed(2),
        transactionStatus: txStatus,
        currency: 'USD',
      });
    }

    const TX_BATCH = 1000;
    for (let i = 0; i < txRows.length; i += TX_BATCH) {
      await db.insert(transactions).values(txRows.slice(i, i + TX_BATCH));
    }
    console.log(`Inserted ${txRows.length} transactions.`);
    console.log('Seed completed successfully.');
  } finally {
    await pool.end();
  }
}

seedDatabase().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
