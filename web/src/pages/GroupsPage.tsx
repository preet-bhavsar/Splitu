import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Briefcase,
  ChevronRight,
  Home,
  Plane,
  Plus,
  Search,
  Users,
} from 'lucide-react';
import { Badge, Button, Card, EmptyState, Input, MoneyText, PageHeader } from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';
import { computeDetailedBalances, formatINR } from '@/core/money';
import type { GroupCategory } from '@/types/models';

const CATEGORIES: Array<'All' | GroupCategory> = ['All', 'Friends', 'Travel', 'Home', 'Office', 'Family', 'Other'];

function categoryIcon(cat: GroupCategory) {
  switch (cat) {
    case 'Travel':
      return <Plane size={20} />;
    case 'Home':
      return <Home size={20} />;
    case 'Office':
      return <Briefcase size={20} />;
    default:
      return <Users size={20} />;
  }
}

export function GroupsPage() {
  const navigate = useNavigate();
  const { groups, expenses, settlements, currentUserId } = useAppStore();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | GroupCategory>('All');

  const rows = useMemo(() => {
    return groups
      .filter((g) => category === 'All' || g.category === category)
      .filter((g) => g.name.toLowerCase().includes(search.trim().toLowerCase()))
      .map((g) => {
        const gExp = expenses.filter((e) => e.groupId === g.id && !e.deletedAt);
        const gSet = settlements.filter((s) => s.groupId === g.id);
        const totalSpend = gExp.reduce((s, e) => s + e.totalAmountMinor, 0);
        const balances = computeDetailedBalances(gExp, gSet);
        const myNet = balances.get(currentUserId)?.netMinor ?? 0;
        const activeMembers = g.members.filter((m) => !m.removedAt).length;
        return { group: g, totalSpend, expenseCount: gExp.length, myNet, activeMembers };
      });
  }, [groups, expenses, settlements, currentUserId, search, category]);

  return (
    <div>
      <PageHeader
        title="Groups"
        subtitle="Manage shared trips, homes, offices, and family circles."
        action={
          <Button onClick={() => navigate('/groups/new')}>
            <Plus size={16} /> Create Group
          </Button>
        }
      />

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#71717A]" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search groups…"
            className="pl-10"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                category === c
                  ? 'bg-[#FF7A00] text-[#0B0B0D] font-bold'
                  : 'border border-[#303034] bg-[#171719] text-[#A1A1AA] hover:bg-[#222225]'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={<Users size={26} />}
          title="No groups found"
          description="Create a new group or clear your search filters."
          action={<Button onClick={() => navigate('/groups/new')}>Create Group</Button>}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map(({ group, totalSpend, expenseCount, myNet, activeMembers }) => (
            <Link key={group.id} to={`/groups/${group.id}`}>
              <Card className="flex h-full flex-col justify-between transition-all hover:border-[#FF7A00]/50 hover:shadow-elevated">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FF7A00]/15 text-[#FF7A00]">
                      {categoryIcon(group.category)}
                    </div>
                    <Badge tone="neutral">{group.category}</Badge>
                  </div>
                  <h3 className="mt-4 text-lg font-extrabold text-white">{group.name}</h3>
                  {group.description ? (
                    <p className="mt-1 line-clamp-2 text-xs text-[#A1A1AA]">{group.description}</p>
                  ) : null}
                </div>

                <div className="mt-5 border-t border-[#303034] pt-4">
                  <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
                    <span>{activeMembers} members · {expenseCount} expenses</span>
                    <span>Total: {formatINR(totalSpend, { compactWhole: true })}</span>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between">
                    <div>
                      <MoneyText paise={myNet} colored showSign className="text-base" />
                      <span className="ml-1.5 text-xs text-[#A1A1AA]">
                        {myNet > 0 ? 'owed to you' : myNet < 0 ? 'you owe' : 'settled up'}
                      </span>
                    </div>
                    <ChevronRight size={16} className="text-[#71717A]" />
                  </div>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
