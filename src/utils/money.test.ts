import { describe, it, expect } from 'vitest';
import {
  toPaise,
  fromPaise,
  splitEqualPaise,
  splitByPercentPaise,
  validateCustomSplits,
  calculateRoomPeriodSummary,
  calculateSettlementInstructions,
  formatSettlementSentence,
  formatCurrency,
} from './money';
import { Expense, ExpenseSplit, RoomMember, Settlement } from '../types';

const makeMember = (userId: string, displayName: string, active = true): RoomMember => ({
  id: `room_${userId}`,
  roomId: 'room1',
  userId,
  displayName,
  avatarColor: '#0f766e',
  role: userId === 'satyam' ? 'owner' : 'member',
  joinedAt: '2027-01-01T00:00:00.000Z',
  active,
  createdAt: '2027-01-01T00:00:00.000Z',
  updatedAt: '2027-01-01T00:00:00.000Z',
  createdBy: userId,
});

describe('RoomKhata Financial Engine (Integer Paise)', () => {
  it('converts rupees to exact integer paise without floating-point drift', () => {
    expect(toPaise(19.99)).toBe(1999);
    expect(toPaise('1250.50')).toBe(125050);
    expect(toPaise('1,000')).toBe(100000);
    expect(toPaise('0.1')).toBe(10);
    expect(toPaise(0.1 + 0.2)).toBe(30);
    expect(fromPaise(125050)).toBe(1250.5);
  });

  it('splits ₹100 equally across 3 members with zero paise lost', () => {
    const splits = splitEqualPaise(10000, ['a', 'b', 'c']);
    expect(splits).toEqual({ a: 3334, b: 3333, c: 3333 });
    expect(Object.values(splits).reduce((s, v) => s + v, 0)).toBe(10000);
  });

  it('splits by percentage using largest remainder method', () => {
    const result = splitByPercentPaise(10000, { a: 50, b: 30, c: 20 });
    expect(result.isValid).toBe(true);
    expect(result.shares).toEqual({ a: 5000, b: 3000, c: 2000 });

    const odd = splitByPercentPaise(100, { a: 33.33, b: 33.33, c: 33.34 });
    expect(odd.isValid).toBe(true);
    expect(Object.values(odd.shares).reduce((s, v) => s + v, 0)).toBe(100);
  });

  it('validates custom amount splits strictly against total paise', () => {
    expect(validateCustomSplits(10000, { a: 6000, b: 4000 }).isValid).toBe(true);
    expect(validateCustomSplits(10000, { a: 6000, b: 3999 }).isValid).toBe(false);
    expect(validateCustomSplits(10000, { a: 6000, b: 3999 }).diffPaise).toBe(1);
    expect(validateCustomSplits(10000, { a: -100, b: 10100 }).isValid).toBe(false);
  });

  it('matches the exact Satyam and Rahul example specification', () => {
    const members = [makeMember('satyam', 'Satyam'), makeMember('rahul', 'Rahul')];

    const expenses: Expense[] = [
      {
        id: 'e1',
        roomId: 'room1',
        title: 'Groceries',
        amountPaise: 100000, // ₹1,000
        paidBy: 'satyam',
        date: '2027-01-01',
        monthKey: '2027-01',
        categoryId: 'grocery',
        categoryName: 'Grocery',
        isShared: true,
        splitType: 'equal',
        participantIds: ['satyam', 'rahul'],
        createdAt: '2027-01-01T10:00:00.000Z',
        updatedAt: '2027-01-01T10:00:00.000Z',
        createdBy: 'satyam',
      },
      {
        id: 'e2',
        roomId: 'room1',
        title: 'Electricity Bill',
        amountPaise: 150000, // ₹1,500
        paidBy: 'rahul',
        date: '2027-01-02',
        monthKey: '2027-01',
        categoryId: 'electricity',
        categoryName: 'Electricity',
        isShared: true,
        splitType: 'equal',
        participantIds: ['satyam', 'rahul'],
        createdAt: '2027-01-02T10:00:00.000Z',
        updatedAt: '2027-01-02T10:00:00.000Z',
        createdBy: 'rahul',
      },
      {
        id: 'e3',
        roomId: 'room1',
        title: 'Personal Headphones',
        amountPaise: 200000, // ₹2,000 personal (must NOT affect settlement)
        paidBy: 'satyam',
        date: '2027-01-03',
        monthKey: '2027-01',
        categoryId: 'other',
        categoryName: 'Other',
        isShared: false,
        splitType: 'equal',
        participantIds: ['satyam'],
        createdAt: '2027-01-03T10:00:00.000Z',
        updatedAt: '2027-01-03T10:00:00.000Z',
        createdBy: 'satyam',
      },
    ];

    const splits: ExpenseSplit[] = [
      { id: 's1', roomId: 'room1', expenseId: 'e1', memberId: 'satyam', sharePaise: 50000, createdAt: '', updatedAt: '', createdBy: 'satyam' },
      { id: 's2', roomId: 'room1', expenseId: 'e1', memberId: 'rahul', sharePaise: 50000, createdAt: '', updatedAt: '', createdBy: 'satyam' },
      { id: 's3', roomId: 'room1', expenseId: 'e2', memberId: 'satyam', sharePaise: 75000, createdAt: '', updatedAt: '', createdBy: 'rahul' },
      { id: 's4', roomId: 'room1', expenseId: 'e2', memberId: 'rahul', sharePaise: 75000, createdAt: '', updatedAt: '', createdBy: 'rahul' },
    ];

    const summary = calculateRoomPeriodSummary(members, expenses, splits, []);

    expect(summary.totalSharedExpensePaise).toBe(250000); // ₹2,500
    expect(summary.totalPersonalExpensePaise).toBe(200000); // ₹2,000
    expect(summary.totalRoomExpensePaise).toBe(450000); // ₹4,500

    const satyam = summary.memberBalances.find((m) => m.memberId === 'satyam')!;
    const rahul = summary.memberBalances.find((m) => m.memberId === 'rahul')!;

    expect(satyam.totalSharedPaidPaise).toBe(100000);
    expect(satyam.totalPersonalPaidPaise).toBe(200000);
    expect(satyam.totalAssignedSharePaise).toBe(125000);
    expect(satyam.netBalancePaise).toBe(-25000);
    expect(satyam.status).toBe('owes');

    expect(rahul.totalSharedPaidPaise).toBe(150000);
    expect(rahul.totalAssignedSharePaise).toBe(125000);
    expect(rahul.netBalancePaise).toBe(25000);
    expect(rahul.status).toBe('receives');

    expect(summary.instructions).toHaveLength(1);
    expect(formatSettlementSentence(summary.instructions[0], 'INR')).toBe(
      'Satyam needs to pay Rahul ₹250.'
    );

    // After marking paid, balance becomes zero WITHOUT altering historical expenses
    const paidSettlement: Settlement = {
      id: 'st1',
      roomId: 'room1',
      fromMemberId: 'satyam',
      toMemberId: 'rahul',
      amountPaise: 25000,
      status: 'paid',
      paymentDate: '2027-01-05',
      monthKey: '2027-01',
      note: 'UPI transfer',
      createdAt: '',
      updatedAt: '',
      createdBy: 'satyam',
    };

    const settledSummary = calculateRoomPeriodSummary(members, expenses, splits, [paidSettlement]);
    expect(settledSummary.instructions).toHaveLength(0);
    expect(settledSummary.totalSharedExpensePaise).toBe(250000);
    expect(settledSummary.memberBalances.every((m) => m.netBalancePaise === 0)).toBe(true);
  });

  it('excludes newly joined members from historical expenses', () => {
    const members = [
      makeMember('satyam', 'Satyam'),
      makeMember('rahul', 'Rahul'),
      makeMember('amit', 'Amit'), // joined later
    ];
    const expenses: Expense[] = [
      {
        id: 'e1',
        roomId: 'room1',
        title: 'Old Rent',
        amountPaise: 100000,
        paidBy: 'satyam',
        date: '2027-01-01',
        monthKey: '2027-01',
        categoryId: 'rent',
        categoryName: 'Rent',
        isShared: true,
        splitType: 'equal',
        participantIds: ['satyam', 'rahul'],
        createdAt: '',
        updatedAt: '',
        createdBy: 'satyam',
      },
    ];
    const splits: ExpenseSplit[] = [
      { id: 's1', roomId: 'room1', expenseId: 'e1', memberId: 'satyam', sharePaise: 50000, createdAt: '', updatedAt: '', createdBy: 'satyam' },
      { id: 's2', roomId: 'room1', expenseId: 'e1', memberId: 'rahul', sharePaise: 50000, createdAt: '', updatedAt: '', createdBy: 'satyam' },
    ];
    const summary = calculateRoomPeriodSummary(members, expenses, splits, []);
    const amit = summary.memberBalances.find((m) => m.memberId === 'amit')!;
    expect(amit.totalAssignedSharePaise).toBe(0);
    expect(amit.netBalancePaise).toBe(0);
    expect(amit.status).toBe('settled');
  });

  it('minimizes settlement transactions across 4 members', () => {
    const instructions = calculateSettlementInstructions([
      { memberId: 'a', displayName: 'A', netBalancePaise: -50000 },
      { memberId: 'b', displayName: 'B', netBalancePaise: -30000 },
      { memberId: 'c', displayName: 'C', netBalancePaise: 60000 },
      { memberId: 'd', displayName: 'D', netBalancePaise: 20000 },
    ]);
    expect(instructions).toHaveLength(3);
    const totalOut = instructions.reduce((s, i) => s + i.amountPaise, 0);
    expect(totalOut).toBe(80000);
  });

  it('formats INR currency properly', () => {
    expect(formatCurrency(125000, 'INR')).toBe('₹1,250');
    expect(formatCurrency(125050, 'INR')).toBe('₹1,250.50');
    expect(formatCurrency(-25000, 'INR')).toBe('-₹250');
    expect(formatCurrency(25000, 'INR', { showSign: true })).toBe('+₹250');
  });
});
