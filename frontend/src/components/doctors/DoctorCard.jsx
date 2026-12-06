// Doctor card in search results: photo (initials), name, specialization,
// experience, rating, fee, next available slot, Book Now + View Profile.
import { Link } from 'react-router';
import { Briefcase, Clock } from 'lucide-react';
import { formatCurrency, formatFriendlyDate, formatTime } from '../../utils/format';
import { Avatar, Badge, Card, StarRating } from '../ui';

export default function DoctorCard({ doctor: d, basePath = '/patient' }) {
  const next = d.nextAvailableSlot;
  return (
    <Card className="flex flex-col p-5 transition hover:shadow-md">
      <div className="flex gap-4">
        <Avatar name={d.name} size="lg" />
        <div className="min-w-0 flex-1">
          <Link to={`${basePath}/doctors/${d.id}`} className="font-semibold text-slate-900 hover:text-brand-700">
            {d.name}
          </Link>
          <div className="mt-1">
            <Badge tone="teal">{d.specialization}</Badge>
          </div>
          <p className="mt-1.5 line-clamp-1 text-xs text-slate-500">{d.qualifications}</p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-3 text-center">
        <div>
          <p className="flex items-center justify-center gap-1 text-sm font-semibold text-slate-800">
            <Briefcase className="size-3.5 text-slate-500" aria-hidden /> {d.experienceYears} yrs
          </p>
          <p className="text-[11px] text-slate-500">Experience</p>
        </div>
        <div>
          <div className="flex justify-center"><StarRating value={d.rating} /></div>
          <p className="text-[11px] text-slate-500">{d.rating.toFixed(1)} · {d.reviewCount} reviews</p>
        </div>
        <div>
          <p className="text-sm font-semibold text-slate-800">{formatCurrency(d.consultationFee)}</p>
          <p className="text-[11px] text-slate-500">Consultation</p>
        </div>
      </div>

      <p className="mt-3 flex items-center gap-1.5 text-sm">
        <Clock className="size-4 text-slate-500" aria-hidden />
        {next ? (
          <>
            <span className="text-slate-500">Next available:</span>
            <span className="font-medium text-emerald-700">
              {formatFriendlyDate(next.date)}, {formatTime(next.time)}
            </span>
          </>
        ) : (
          <span className="text-slate-500">No free slots in the next 2 weeks</span>
        )}
      </p>

      <div className="mt-4 flex gap-2">
        <Link
          to={`${basePath}/doctors/${d.id}`}
          className="inline-flex h-10 flex-1 items-center justify-center rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          View profile
        </Link>
        <Link
          to={`${basePath}/book/${d.id}${next ? `?date=${next.date}` : ''}`}
          className="inline-flex h-10 flex-1 items-center justify-center rounded-lg bg-brand-700 text-sm font-medium text-white shadow-sm hover:bg-brand-800"
        >
          Book now
        </Link>
      </div>
    </Card>
  );
}
