import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CalendarClock, Plus, Users } from 'lucide-react';
import { useFixHomeStore } from '../store/useFixHomeStore';
import { formatDate, formatTime12h, todayISO } from '../utils/format';
import { can } from '../utils/permissions';
import { PageHeader } from '../components/ui/PageHeader';
import { Card, CardBody, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { StatusChip } from '../components/ui/StatusChip';
import { Tabs } from '../components/ui/Tabs';
import { Field, Input, Select, Textarea } from '../components/ui/FormField';
import { Modal } from '../components/ui/Modal';

export function TechniciansVisitsPage() {
  const navigate = useNavigate();
  const activeRole = useFixHomeStore((s) => s.activeRole);
  const branch = useFixHomeStore((s) => s.selectedBranch);
  const settings = useFixHomeStore((s) => s.settings);
  const technicians = useFixHomeStore((s) => s.technicians);
  const visits = useFixHomeStore((s) => s.visits);
  const tickets = useFixHomeStore((s) => s.tickets);
  const customers = useFixHomeStore((s) => s.customers);
  const createVisit = useFixHomeStore((s) => s.createVisit);
  const updateVisit = useFixHomeStore((s) => s.updateVisit);
  const pushToast = useFixHomeStore((s) => s.pushToast);

  const canCreate = can(activeRole, 'technicians', 'create');

  const [tab, setTab] = useState<'timeline' | 'roster'>('timeline');
  const [selectedDate, setSelectedDate] = useState(todayISO());
  const [scheduleOpen, setScheduleOpen] = useState(false);

  const [form, setForm] = useState({
    ticketId: '',
    technicianId: '',
    visitDate: todayISO(),
    startTime: '10:00',
    endTime: '12:00',
    zone: 'Adyar',
    completionNote: '',
  });

  const ticketMap = useMemo(() => new Map(tickets.map((t) => [t.id, t])), [tickets]);
  const customerMap = useMemo(() => new Map(customers.map((c) => [c.id, c])), [customers]);

  const branchTechs = useMemo(
    () => technicians.filter((t) => !t.archived && (branch === 'ALL' || t.branch === branch)),
    [technicians, branch]
  );

  const dayVisits = useMemo(
    () => visits.filter((v) => v.visitDate === selectedDate && v.status !== 'Cancelled'),
    [visits, selectedDate]
  );

  const handleSchedule = () => {
    if (!form.ticketId || !form.technicianId) {
      pushToast('Select ticket and technician', undefined, 'warning');
      return;
    }
    const res = createVisit({
      ...form,
      status: 'Scheduled',
    });
    if (!res.ok) {
      pushToast('Schedule conflict', res.error, 'error');
      return;
    }
    pushToast('Visit scheduled', `${res.data?.refId} added to timeline.`, 'success');
    setScheduleOpen(false);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Technicians & Visits"
        subtitle="Dispatch timeline by shift, skills, zones, and automatic overlap conflict checking"
        actions={
          canCreate && (
            <Button size="sm" onClick={() => setScheduleOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Schedule Visit
            </Button>
          )
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          tabs={[
            { key: 'timeline', label: 'Dispatch Timeline', count: dayVisits.length },
            { key: 'roster', label: 'Technician Roster', count: branchTechs.length },
          ]}
          value={tab}
          onChange={setTab}
        />
        {tab === 'timeline' && (
          <div className="flex items-center gap-2">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Date:</label>
            <Input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="h-8 w-40 text-xs"
            />
            <Button variant="outline" size="sm" onClick={() => setSelectedDate(todayISO())}>
              Today
            </Button>
          </div>
        )}
      </div>

      {tab === 'timeline' ? (
        <div className="space-y-3">
          {branchTechs.map((tech) => {
            const techVisits = dayVisits
              .filter((v) => v.technicianId === tech.id)
              .sort((a, b) => a.startTime.localeCompare(b.startTime));
            const loadPct = Math.min(100, Math.round((techVisits.length / tech.maxDailyVisits) * 100));

            return (
              <Card key={tech.id}>
                <CardBody className="flex flex-col gap-3 p-3.5 lg:flex-row lg:items-center">
                  <div className="w-full shrink-0 lg:w-64">
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        to={`/technicians/${tech.id}`}
                        className="text-sm font-bold text-[#1C232B] hover:text-[#1565D8] dark:text-white"
                      >
                        {tech.name}
                      </Link>
                      <StatusChip status={tech.status} />
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      {tech.branch} • {tech.shiftName} ({formatTime12h(tech.shiftStart)}–{formatTime12h(tech.shiftEnd)})
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {tech.zones.map((z) => (
                        <span key={z} className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {z}
                        </span>
                      ))}
                    </div>
                    <div className="mt-2">
                      <div className="flex justify-between text-[10px] text-slate-400 mb-0.5">
                        <span>Workload</span>
                        <span>{techVisits.length} / {tech.maxDailyVisits} slots</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className={`h-full rounded-full ${loadPct >= 80 ? 'bg-amber-500' : 'bg-[#1565D8]'}`}
                          style={{ width: `${loadPct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex-1">
                    {techVisits.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-slate-200 px-4 py-5 text-center text-xs text-slate-400 dark:border-slate-700">
                        No visits assigned for {formatDate(selectedDate, settings.dateFormat)}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
                        {techVisits.map((v) => {
                          const tkt = ticketMap.get(v.ticketId);
                          const cust = tkt ? customerMap.get(tkt.customerId) : undefined;
                          return (
                            <div
                              key={v.id}
                              className="rounded-lg border border-[#D4E3FC] bg-[#F4F8FF] p-2.5 text-xs dark:border-blue-900/60 dark:bg-blue-950/25"
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-[#1565D8]">
                                  <CalendarClock className="h-3 w-3" />
                                  {formatTime12h(v.startTime)}–{formatTime12h(v.endTime)}
                                </span>
                                <StatusChip status={v.status} />
                              </div>
                              <div className="mt-1 font-semibold text-[#1C232B] dark:text-white">
                                <Link to={`/tickets/${v.ticketId}`} className="hover:underline">
                                  {tkt?.refId ?? v.refId}
                                </Link>{' '}
                                — {cust?.name ?? 'Customer'}
                              </div>
                              <div className="text-[10px] text-slate-500">Zone: {v.zone}</div>
                              {v.status !== 'Completed' && (
                                <div className="mt-2 flex gap-1">
                                  {v.status === 'Scheduled' && (
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      className="h-6 text-[10px]"
                                      onClick={() => updateVisit(v.id, { status: 'Checked In' })}
                                    >
                                      Check In
                                    </Button>
                                  )}
                                  <Button
                                    variant="success"
                                    size="sm"
                                    className="h-6 text-[10px]"
                                    onClick={() => updateVisit(v.id, { status: 'Completed' })}
                                  >
                                    Complete
                                  </Button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </CardBody>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {branchTechs.map((tech) => (
            <Card key={tech.id} className="cursor-pointer hover:border-[#1565D8]/60" onClick={() => navigate(`/technicians/${tech.id}`)}>
              <CardHeader
                title={tech.name}
                description={`${tech.refId} • ${tech.branch} Hub`}
                actions={<StatusChip status={tech.status} />}
              />
              <CardBody className="space-y-2 text-xs">
                <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                  <Users className="h-3.5 w-3.5 text-[#1565D8]" />
                  <span>{tech.phone}</span>
                </div>
                <div>
                  <span className="text-[10px] font-semibold uppercase text-slate-400">Skills</span>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {tech.skills.map((s) => (
                      <span key={s} className="rounded bg-[#EAF2FE] px-1.5 py-0.5 text-[10px] font-medium text-[#1565D8] dark:bg-blue-950/60 dark:text-blue-300">
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="text-[11px] text-slate-500">
                  Shift: {tech.shiftName} ({formatTime12h(tech.shiftStart)}–{formatTime12h(tech.shiftEnd)}) • Max {tech.maxDailyVisits}/day
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={scheduleOpen}
        onClose={() => setScheduleOpen(false)}
        title="Schedule Technician Visit"
        subtitle="Overlap conflicts are blocked automatically."
        footer={
          <>
            <Button variant="outline" onClick={() => setScheduleOpen(false)}>Cancel</Button>
            <Button onClick={handleSchedule}>Schedule Visit</Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Service Ticket" required>
            <Select
              value={form.ticketId}
              onChange={(e) => {
                const t = ticketMap.get(e.target.value);
                const c = t ? customerMap.get(t.customerId) : undefined;
                setForm({
                  ...form,
                  ticketId: e.target.value,
                  zone: c?.area ?? form.zone,
                });
              }}
            >
              <option value="">Select ticket...</option>
              {tickets.filter((t) => !t.archived && !['Cancelled', 'Invoiced'].includes(t.status)).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.refId} — {customerMap.get(t.customerId)?.name} ({t.status})
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Technician" required>
            <Select value={form.technicianId} onChange={(e) => setForm({ ...form, technicianId: e.target.value })}>
              <option value="">Select technician...</option>
              {technicians.filter((t) => !t.archived && t.status !== 'On Leave').map((t) => (
                <option key={t.id} value={t.id}>{t.name} ({t.branch} • {t.shiftName})</option>
              ))}
            </Select>
          </Field>
          <Field label="Date" required>
            <Input type="date" value={form.visitDate} onChange={(e) => setForm({ ...form, visitDate: e.target.value })} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Start Time" required>
              <Input type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} />
            </Field>
            <Field label="End Time" required>
              <Input type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} />
            </Field>
          </div>
          <Field label="Zone">
            <Input value={form.zone} onChange={(e) => setForm({ ...form, zone: e.target.value })} />
          </Field>
          <Field label="Dispatch Note">
            <Textarea value={form.completionNote} onChange={(e) => setForm({ ...form, completionNote: e.target.value })} />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
