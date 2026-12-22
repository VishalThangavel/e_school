import { useCallback, useEffect, useState } from 'react';
import api, { getApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import LoadingSpinner from '../components/ui/LoadingSpinner';
import Modal from '../components/ui/Modal';

export default function TimetablePage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isStaff = user?.role === 'admin' || user?.role === 'teacher';

  const [slots, setSlots] = useState([]);
  const [grade, setGrade] = useState('All');
  const [dayOfWeek, setDayOfWeek] = useState('All');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: '',
    subjectCode: 'PHY-101',
    subjectName: 'Physics',
    grade: 'Grade 10',
    section: 'A',
    teacherName: 'Dr. Priya Nair',
    roomName: 'Room 304',
    dayOfWeek: 'Thursday',
    startTime: '03:00 PM',
    endTime: '04:00 PM',
    status: 'Scheduled',
  });

  const loadSlots = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/timetable', { params: { grade, dayOfWeek } });
      setSlots(res.data.data || []);
    } catch (err) {
      showToast(getApiError(err, 'Failed to load timetable'), 'error');
    } finally {
      setLoading(false);
    }
  }, [grade, dayOfWeek, showToast]);

  useEffect(() => {
    loadSlots();
  }, [loadSlots]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      title: '',
      subjectCode: 'PHY-101',
      subjectName: 'Physics',
      grade: 'Grade 10',
      section: 'A',
      teacherName: user?.name || 'Dr. Priya Nair',
      roomName: 'Room 304',
      dayOfWeek: 'Thursday',
      startTime: '03:00 PM',
      endTime: '04:00 PM',
      status: 'Scheduled',
    });
    setModalOpen(true);
  };

  const openEdit = (slot) => {
    setEditing(slot);
    setForm({
      title: slot.title,
      subjectCode: slot.subjectCode,
      subjectName: slot.subjectName,
      grade: slot.grade,
      section: slot.section,
      teacherName: slot.teacherName,
      roomName: slot.roomName,
      dayOfWeek: slot.dayOfWeek,
      startTime: slot.startTime,
      endTime: slot.endTime,
      status: slot.status,
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/timetable/${editing._id}`, form);
        showToast('Timetable slot updated', 'success');
      } else {
        await api.post('/timetable', form);
        showToast('Timetable slot added', 'success');
      }
      setModalOpen(false);
      loadSlots();
    } catch (err) {
      showToast(getApiError(err, 'Failed to save slot'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/timetable/${id}`);
      showToast('Timetable slot removed', 'info');
      loadSlots();
    } catch (err) {
      showToast(getApiError(err, 'Delete failed'), 'error');
    }
  };

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <select
            value={grade}
            onChange={(e) => setGrade(e.target.value)}
            className="rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-sm"
          >
            <option value="All">All Grades</option>
            <option value="Grade 9">Grade 9</option>
            <option value="Grade 10">Grade 10</option>
            <option value="Grade 11">Grade 11</option>
            <option value="Grade 12">Grade 12</option>
          </select>
          <select
            value={dayOfWeek}
            onChange={(e) => setDayOfWeek(e.target.value)}
            className="rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-sm"
          >
            <option value="All">All Days</option>
            <option value="Monday">Monday</option>
            <option value="Tuesday">Tuesday</option>
            <option value="Wednesday">Wednesday</option>
            <option value="Thursday">Thursday</option>
            <option value="Friday">Friday</option>
          </select>
        </div>

        {isStaff && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-md bg-primary text-on-primary font-label text-label-md cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
            <span>Add Class Slot</span>
          </button>
        )}
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : slots.length === 0 ? (
        <EmptyState icon="calendar_month" title="No classes scheduled for this filter" />
      ) : (
        <article className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                    Time & Day
                  </th>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                    Session
                  </th>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                    Class
                  </th>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                    Faculty & Room
                  </th>
                  <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                    Status
                  </th>
                  {isStaff && (
                    <th className="px-gutter-lg py-gutter-sm font-label text-label-md text-on-surface-variant">
                      Action
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {slots.map((slot) => (
                  <tr key={slot._id} className="hover:bg-surface-container-low/60">
                    <td className="px-gutter-lg py-gutter-md">
                      <span className="font-mono text-mono-sm text-primary tabular-nums block">
                        {slot.startTime} – {slot.endTime}
                      </span>
                      <span className="font-body text-body-sm text-outline">{slot.dayOfWeek}</span>
                    </td>
                    <td className="px-gutter-lg py-gutter-md">
                      <span className="font-label text-label-lg text-on-surface block">
                        {slot.title}
                      </span>
                      <span className="font-body text-body-sm text-on-surface-variant">
                        {slot.subjectCode} · {slot.subjectName}
                      </span>
                    </td>
                    <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface">
                      {slot.grade}-{slot.section}
                    </td>
                    <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface-variant">
                      {slot.teacherName} · {slot.roomName}
                    </td>
                    <td className="px-gutter-lg py-gutter-md">
                      <Badge variant={slot.status === 'In Progress' ? 'success' : 'neutral'}>
                        {slot.status}
                      </Badge>
                    </td>
                    {isStaff && (
                      <td className="px-gutter-lg py-gutter-md">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(slot)}
                            className="p-1.5 text-on-surface-variant hover:bg-surface-container-low rounded-md cursor-pointer"
                            aria-label="Edit slot"
                          >
                            <span className="material-symbols-outlined text-[18px]">edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(slot._id)}
                            className="p-1.5 text-error hover:bg-error-container/40 rounded-md cursor-pointer"
                            aria-label="Remove slot"
                          >
                            <span className="material-symbols-outlined text-[18px]">delete</span>
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Timetable Slot' : 'Schedule Timetable Slot'}
      >
        <form onSubmit={handleSave} className="flex flex-col gap-gutter-md">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md">Session Title</span>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Physics Revision Workshop"
              className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
            />
          </label>
          <div className="grid grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Subject Name</span>
              <input
                type="text"
                required
                value={form.subjectName}
                onChange={(e) => setForm({ ...form, subjectName: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Subject Code</span>
              <input
                type="text"
                required
                value={form.subjectCode}
                onChange={(e) => setForm({ ...form, subjectCode: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              />
            </label>
          </div>
          <div className="grid grid-cols-3 gap-gutter-sm">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Grade</span>
              <select
                value={form.grade}
                onChange={(e) => setForm({ ...form, grade: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-sm py-gutter-sm font-body text-body-md"
              >
                <option value="Grade 9">Grade 9</option>
                <option value="Grade 10">Grade 10</option>
                <option value="Grade 11">Grade 11</option>
                <option value="Grade 12">Grade 12</option>
              </select>
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Section</span>
              <input
                type="text"
                value={form.section}
                onChange={(e) => setForm({ ...form, section: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-sm py-gutter-sm font-body text-body-md"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Day</span>
              <select
                value={form.dayOfWeek}
                onChange={(e) => setForm({ ...form, dayOfWeek: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-sm py-gutter-sm font-body text-body-md"
              >
                <option value="Monday">Monday</option>
                <option value="Tuesday">Tuesday</option>
                <option value="Wednesday">Wednesday</option>
                <option value="Thursday">Thursday</option>
                <option value="Friday">Friday</option>
              </select>
            </label>
          </div>
          <div className="grid grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Teacher Name</span>
              <input
                type="text"
                required
                value={form.teacherName}
                onChange={(e) => setForm({ ...form, teacherName: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Room</span>
              <input
                type="text"
                required
                value={form.roomName}
                onChange={(e) => setForm({ ...form, roomName: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md"
              />
            </label>
          </div>
          <div className="grid grid-cols-3 gap-gutter-sm">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Start Time</span>
              <input
                type="text"
                required
                value={form.startTime}
                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-sm py-gutter-sm font-body text-body-md"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">End Time</span>
              <input
                type="text"
                required
                value={form.endTime}
                onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-sm py-gutter-sm font-body text-body-md"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Status</span>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="rounded-md border border-outline-variant px-gutter-sm py-gutter-sm font-body text-body-md"
              >
                <option value="Scheduled">Scheduled</option>
                <option value="In Progress">In Progress</option>
                <option value="Up Next">Up Next</option>
                <option value="Completed">Completed</option>
              </select>
            </label>
          </div>
          <div className="flex justify-end gap-gutter-sm">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-gutter-md py-gutter-sm rounded-md border border-outline-variant font-label text-label-md cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-gutter-lg py-gutter-sm rounded-md bg-primary text-on-primary font-label text-label-md cursor-pointer"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Slot'}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
