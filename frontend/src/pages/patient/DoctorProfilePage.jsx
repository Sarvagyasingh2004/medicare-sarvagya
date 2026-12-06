// Doctor profile: bio, qualifications, timings, fee, next slot, reviews
// (paginated with "Load more"), Book Appointment.
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft, Briefcase, CalendarCheck, Clock, GraduationCap, MessageSquareQuote, CalendarX2 } from 'lucide-react';
import api, { getErrorMessage, unwrap } from '../../api/client';
import useFetch from '../../hooks/useFetch';
import { formatCurrency, formatFriendlyDate, formatTime, timeAgo } from '../../utils/format';
import {
  Avatar, Badge, Button, Card, CardHeader, EmptyState, ErrorState, PageLoader, StarRating,
} from '../../components/ui';

export default function DoctorProfilePage({ basePath = '/patient' }) {
  const { id } = useParams();
  const { data: doctor, loading, error, refetch } = useFetch(() => api.get(`/doctors/${id}`), [id]);
  const [moreReviews, setMoreReviews] = useState([]);
  const [reviewPage, setReviewPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState('');

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={refetch} />;

  const reviews = [...doctor.reviews, ...moreReviews];
  const hasMore = reviews.length < doctor.reviewCount;
  const t = doctor.timings;
  const next = doctor.nextAvailableSlot;

  const loadMore = async () => {
    setLoadingMore(true);
    setMoreError('');
    try {
      // profile shows the first 5; fetch the rest 5 at a time
      const { data } = unwrap(await api.get(`/doctors/${id}/reviews`, { params: { page: reviewPage + 1, limit: 5 } }), true);
      setMoreReviews((r) => [...r, ...data]);
      setReviewPage((p) => p + 1);
    } catch (err) {
      setMoreError(getErrorMessage(err));
    } finally {
      setLoadingMore(false);
    }
  };

  const bookLink = `${basePath}/book/${doctor.id}${next ? `?date=${next.date}` : ''}`;

  return (
    <>
      <Link to={`${basePath}/doctors`} className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-slate-800">
        <ArrowLeft className="size-4" /> All doctors
      </Link>

      <Card className="overflow-hidden">
        <div className="h-20 bg-gradient-to-r from-brand-700 to-brand-500" />
        <div className="px-5 pb-5 sm:px-6">
          <div className="-mt-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-end gap-4">
              <Avatar name={doctor.name} size="xl" className="ring-4 ring-white" />
              <div className="pb-1">
                <h1 className="text-xl font-semibold text-slate-900">{doctor.name}</h1>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <Badge tone="teal">{doctor.specialization}</Badge>
                  {!doctor.isAvailable && <Badge tone="red">Not taking appointments</Badge>}
                </div>
              </div>
            </div>
            {doctor.isAvailable && (
              <Link to={bookLink} className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-brand-700 px-5 font-medium text-white shadow-sm hover:bg-brand-800">
                <CalendarCheck className="size-5" /> Book appointment
              </Link>
            )}
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: 'Experience', value: `${doctor.experienceYears} years`, icon: Briefcase },
              { label: 'Rating', value: <StarRating value={doctor.rating} showValue />, icon: null },
              { label: 'Consultation fee', value: formatCurrency(doctor.consultationFee), icon: null },
              { label: 'Reviews', value: doctor.reviewCount, icon: MessageSquareQuote },
            ].map((s) => (
              <div key={s.label} className="rounded-lg bg-slate-50 p-3">
                <p className="text-xs text-slate-500">{s.label}</p>
                <div className="mt-1 font-semibold text-slate-800">{s.value}</div>
              </div>
            ))}
          </div>
        </div>
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader title="About" />
            <div className="space-y-4 p-5 text-sm">
              <p className="leading-relaxed text-slate-700">{doctor.bio || 'No bio added yet.'}</p>
              <p className="flex items-start gap-2 text-slate-600">
                <GraduationCap className="mt-0.5 size-4 shrink-0 text-slate-500" aria-hidden />
                {doctor.qualifications}
              </p>
            </div>
          </Card>

          <Card>
            <CardHeader title="Patient reviews" subtitle={`${doctor.reviewCount} reviews · ${doctor.rating.toFixed(1)} average`} />
            <div className="p-5">
              {reviews.length === 0 ? (
                <EmptyState icon={MessageSquareQuote} title="No reviews yet" message="Reviews appear after completed visits." />
              ) : (
                <ul className="divide-y divide-slate-100">
                  {reviews.map((r) => (
                    <li key={r.id} className="py-4 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <Avatar name={r.patientName} size="sm" />
                          <span className="text-sm font-medium text-slate-800">{r.patientName}</span>
                        </div>
                        <span className="text-xs text-slate-500">{timeAgo(r.createdAt)}</span>
                      </div>
                      <div className="mt-2"><StarRating value={r.rating} /></div>
                      {r.comment && <p className="mt-1.5 text-sm text-slate-600">{r.comment}</p>}
                    </li>
                  ))}
                </ul>
              )}
              {moreError && <p className="mt-3 text-sm text-rose-600">{moreError}</p>}
              {hasMore && (
                <Button variant="secondary" className="mt-4 w-full" loading={loadingMore} onClick={loadMore}>
                  Load more reviews
                </Button>
              )}
            </div>
          </Card>
        </div>

        <Card className="h-fit">
          <CardHeader title="Timings" />
          <div className="space-y-4 p-5 text-sm">
            <div className="flex items-start gap-3">
              <Clock className="mt-0.5 size-4 text-slate-500" aria-hidden />
              <div>
                <p className="font-medium text-slate-800">{formatTime(t.startTime)} - {formatTime(t.endTime)}</p>
                <p className="text-slate-500">{t.slotDurationMinutes}-minute appointments</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <CalendarX2 className="mt-0.5 size-4 text-slate-500" aria-hidden />
              <p className="text-slate-700">{t.weeklyOffDay ? `Closed on ${t.weeklyOffDay}s` : 'Open all 7 days'}</p>
            </div>
            <div className="rounded-lg bg-emerald-50 p-3">
              <p className="text-xs text-emerald-700">Next available</p>
              <p className="font-semibold text-emerald-800">
                {next ? `${formatFriendlyDate(next.date)}, ${formatTime(next.time)}` : 'No free slots in the next 2 weeks'}
              </p>
            </div>
          </div>
        </Card>
      </div>
    </>
  );
}
