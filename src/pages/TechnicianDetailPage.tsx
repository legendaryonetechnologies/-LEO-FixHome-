import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarClock, Phone } from 'lucide-react';
import { useFixHomeStore } from '../store/useFixHomeStore';
import { formatDate, formatTime12h } from '../utils/format';
import { PageHeader } from '../components/ui/PageHeader';
import { Card, CardBody, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { StatusChip } from '../components/ui/StatusChip';
import { EmptyState } from '../components/ui/EmptyState';

export function TechnicianDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const settings = useFixHomeStore((s) => s.settings);
  const tech = useFixHomeStore((s) => s.technicians.find((t) => t.id === id));
  const visits = useFixHomeStore((s) => s.visits.filter((v) => v.technicianId === id));
  const tickets = useFixHomeStore((s) => s.tickets);

  if (!tech) {
    return (
      <EmptyState
        title="Technician not found"
        description="Record does not exist in local storage."
        action={<Button onClick={() => navigate('/technicians')}>Back to Dispatch</Button>}
      />
    );
  }

  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" onClick={() => navigate('/technicians')}>
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Technicians & Visits
      </Button>

      <PageHeader
        title={tech.name}
        subtitle={`${tech.refId} • ${tech.branch} Hub • ${tech.shiftName} Shift`}
        badge={<StatusChip status={tech.status} />}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader title="Profile & Skills" />
          <CardBody className="space-y-3 text-xs">
            <div className="flex items-center gap-2">
              <Phone className="h-3.5 w-3.5 text-[#1565D8]" />
              <span>{tech.phone}</span>
            </div>
            <div className="text-slate-500">{tech.email}</div>
            <div>
              <div className="text-[10px] font-semibold uppercase text-slate-400">Shift Hours</div>
              <div className="font-medium">
                {formatTime12h(tech.shiftStart)} – {formatTime12h(tech.shiftEnd)} (Max {tech.maxDailyVisits} visits/day)
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase text-slate-400">Appliance Skills</div>
              <div className="mt-1 flex flex-wrap gap-1">
                {tech.skills.map((s) => (
                  <span key={s} className="rounded bg-[#EAF2FE] px-2 py-0.5 text-[10px] font-semibold text-[#1565D8]">
                    {s}
                  </span>
                ))}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase text-slate-400">Service Zones</div>
              <div className="mt-1 flex flex-wrap gap-1">
                {tech.zones.map((z) => (
                  <span key={z} className="rounded bg-slate-100 px-2 py-0.5 text-[10px] dark:bg-slate-800">
                    {z}
                  </span>
                ))}
              </div>
            </div>
          </CardBody>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title={`Assigned Visits (${visits.length})`} />
          <CardBody className="space-y-2">
            {visits.length === 0 ? (
              <p className="text-xs text-slate-500">No visits assigned.</p>
            ) : (
              visits.map((v) => {
                const tkt = tickets.find((t) => t.id === v.ticketId);
                return (
                  <div
                    key={v.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E9EDF2] p-2.5 text-xs dark:border-[#27313D]"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <CalendarClock className="h-3.5 w-3.5 text-[#1565D8]" />
                        <span className="font-mono font-semibold">{v.refId}</span>
                        {tkt && (
                          <Link to={`/tickets/${tkt.id}`} className="font-mono text-[#1565D8] hover:underline">
                            {tkt.refId}
                          </Link>
                        )}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        {formatDate(v.visitDate, settings.dateFormat)} • {formatTime12h(v.startTime)}–{formatTime12h(v.endTime)} • {v.zone}
                      </div>
                      {v.completionNote && <div className="mt-0.5 text-[11px]">{v.completionNote}</div>}
                    </div>
                    <StatusChip status={v.status} />
                  </div>
                );
              })
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
